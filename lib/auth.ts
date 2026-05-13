import { useSyncExternalStore } from "react";
import { AuthSession, AppUser } from "@/types/auth";
import { createSessionToken } from "@/lib/security";

const STORAGE_KEY = "humanity-system.current-user";
const AUTH_EVENT = "humanity-system:auth-change";
const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;
let cachedStoredUserRaw: string | null | undefined;
let cachedStoredUserSnapshot: AuthSession | null = null;

export function toAuthSession(user: AppUser): AuthSession {
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + SESSION_DURATION_MS);

  return {
    id: user.id,
    employeeNumber: user.employeeNumber,
    name: user.name,
    username: user.username,
    phone: user.phone,
    role: user.role,
    jobTitle: user.jobTitle ?? "",
    branch: user.branch,
    department: user.department,
    accountStatus: user.accountStatus,
    phoneVerified: user.phoneVerified,
    firstLoginCompleted: user.firstLoginCompleted,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt ?? null,
    profileImageUrl: user.profileImageUrl ?? null,
    permissions: user.permissions ?? [],
    token: createSessionToken(),
    issuedAt: issuedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

export function getStoredUser() {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedStoredUserRaw) {
    return cachedStoredUserSnapshot;
  }

  if (raw === null) {
    cachedStoredUserRaw = null;
    cachedStoredUserSnapshot = null;
    return cachedStoredUserSnapshot;
  }

  try {
    cachedStoredUserRaw = raw;
    cachedStoredUserSnapshot = JSON.parse(raw) as AuthSession;
    if (
      !cachedStoredUserSnapshot.token ||
      !cachedStoredUserSnapshot.expiresAt ||
      new Date(cachedStoredUserSnapshot.expiresAt).getTime() <= Date.now()
    ) {
      window.localStorage.removeItem(STORAGE_KEY);
      cachedStoredUserRaw = null;
      cachedStoredUserSnapshot = null;
      return cachedStoredUserSnapshot;
    }
    return cachedStoredUserSnapshot;
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    cachedStoredUserRaw = null;
    cachedStoredUserSnapshot = null;
    return cachedStoredUserSnapshot;
  }
}

function notifyAuthChange() {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function setStoredUser(user: AuthSession) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  notifyAuthChange();
}

export function clearStoredUser() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(STORAGE_KEY);
  notifyAuthChange();
}

function subscribeToAuth(onStoreChange: () => void) {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const handleChange = () => onStoreChange();

  window.addEventListener("storage", handleChange);
  window.addEventListener(AUTH_EVENT, handleChange);

  return () => {
    window.removeEventListener("storage", handleChange);
    window.removeEventListener(AUTH_EVENT, handleChange);
  };
}

export function useStoredUser() {
  return useSyncExternalStore(subscribeToAuth, getStoredUser, () => null);
}

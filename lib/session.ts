import type { NextResponse } from "next/server";
import type { AccountStatus, AppUser, AuthSession, EmployeePermissionRecord, UserRole } from "@/types/auth";
import { createSessionToken } from "@/lib/security";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE_NAME = "humanity-system.session";
export const SESSION_DURATION_MS = 8 * 60 * 60 * 1000; // 8 hours

const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export interface SessionClaims {
  sub: number;
  role: string;
  username: string;
  token: string;
  iat: number;
  exp: number;
}

type CreateSessionOptions = {
  deviceId?: string | null;
};

function getSessionSecret() {
  return process.env.SESSION_SECRET || "humanity-system-dev-session-secret";
}

function encodeBase64Url(value: string) {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(value, "utf8").toString("base64url");
  }

  const bytes = new TextEncoder().encode(value);
  const encoded = btoa(String.fromCharCode(...bytes));
  return encoded.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function decodeBase64Url(value: string) {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(value, "base64url").toString("utf8");
  }

  const normalized = value
    .replaceAll("-", "+")
    .replaceAll("_", "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(normalized);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function signValue(value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(getSessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(value),
  );

  if (typeof Buffer !== "undefined") {
    return Buffer.from(signature).toString("base64url");
  }

  const bytes = Array.from(new Uint8Array(signature));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export async function createSessionClaims(user: Pick<AppUser, "id" | "role" | "username">) {
  const now = Date.now();
  return {
    sub: user.id,
    role: user.role,
    username: user.username,
    token: createSessionToken(),
    iat: now,
    exp: now + SESSION_DURATION_MS,
  } satisfies SessionClaims;
}

export async function encodeSessionCookie(claims: SessionClaims) {
  const payload = encodeBase64Url(JSON.stringify(claims));
  const signature = await signValue(payload);
  return `${payload}.${signature}`;
}

export async function decodeSessionCookie(cookieValue?: string | null) {
  if (!cookieValue) {
    return null;
  }

  const [payload, signature] = cookieValue.split(".");
  if (!payload || !signature) {
    return null;
  }

  const expected = await signValue(payload);
  if (signature !== expected) {
    return null;
  }

  try {
    const claims = JSON.parse(decodeBase64Url(payload)) as SessionClaims;
    if (!claims.exp || claims.exp <= Date.now()) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

export async function createDatabaseSession(
  userId: number,
  token: string,
  expiresAt: Date,
  options: CreateSessionOptions = {},
) {
  const session = await prisma.session.create({
    data: {
      userId,
      token,
      ...(options.deviceId ? { deviceId: options.deviceId } : {}),
      expiresAt,
    },
  });
  return session;
}

export async function deleteDatabaseSessionByToken(token?: string | null) {
  if (!token) {
    return 0;
  }

  const result = await prisma.session.deleteMany({
    where: { token },
  });

  return result.count;
}

export async function verifyDatabaseSession(cookieValue?: string | null) {
  const claims = await decodeSessionCookie(cookieValue);
  if (!claims) {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: { token: claims.token },
    include: { user: { include: { permissions: true } } },
  });

  if (!session || !session.user || session.expiresAt.getTime() <= Date.now()) {
    return null;
  }

  return toAuthSession(
    {
      ...session.user,
      lastLoginAt: session.user.lastLoginAt?.toISOString() ?? null,
      permissions: session.user.permissions.map((permission) => ({
        id: permission.id,
        userId: permission.userId,
        module: permission.module as EmployeePermissionRecord["module"],
        canRead: permission.canRead,
        canCreate: permission.canCreate,
        canUpdate: permission.canUpdate,
        canDelete: permission.canDelete,
        canApprove: permission.canApprove,
        canExport: permission.canExport,
        createdAt: permission.createdAt.toISOString(),
        updatedAt: permission.updatedAt.toISOString(),
      })),
    },
    claims,
  );
}

type SessionUserInput = {
  id: number;
  employeeNumber: string;
  name: string;
  username: string;
  phone: string;
  role: UserRole | string;
  jobTitle?: string | null;
  branch: string;
  department: string;
  accountStatus: AccountStatus | string;
  phoneVerified: boolean;
  firstLoginCompleted: boolean;
  mustChangePassword: boolean;
  lastLoginAt?: string | null;
  profileImageUrl?: string | null;
  permissions?: AuthSession["permissions"];
};

export function toAuthSession(user: SessionUserInput, claims: SessionClaims): AuthSession {
  return {
    id: user.id,
    employeeNumber: user.employeeNumber,
    name: user.name,
    username: user.username,
    phone: user.phone,
    role: user.role as UserRole,
    jobTitle: user.jobTitle ?? "",
    branch: user.branch,
    department: user.department,
    accountStatus: user.accountStatus as AccountStatus,
    phoneVerified: user.phoneVerified,
    firstLoginCompleted: user.firstLoginCompleted,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt ?? null,
    profileImageUrl: user.profileImageUrl ?? null,
    permissions: user.permissions ?? [],
    token: claims.token,
    issuedAt: new Date(claims.iat).toISOString(),
    expiresAt: new Date(claims.exp).toISOString(),
  };
}

export async function buildSessionForUser(user: SessionUserInput, options: CreateSessionOptions = {}) {
  const claims = await createSessionClaims({
    id: user.id,
    role: user.role as UserRole,
    username: user.username,
  });
  const cookieValue = await encodeSessionCookie(claims);
  const session = toAuthSession(user, claims);
  const expiresAt = new Date(claims.exp);

  await createDatabaseSession(user.id, claims.token, expiresAt, options);

  return { claims, cookieValue, session, expiresAt };
}

type CookieTarget = NextResponse | { set: (name: string, value: string, options: Record<string, unknown>) => void };

export function applySessionCookie(target: CookieTarget, cookieValue: string, expiresAt: Date) {
  const cookies = "cookies" in target ? target.cookies : target;
  cookies.set(SESSION_COOKIE_NAME, cookieValue, {
    ...SESSION_COOKIE_OPTIONS,
    expires: expiresAt,
  });
}

export function clearSessionCookie(target: CookieTarget) {
  const cookies = "cookies" in target ? target.cookies : target;
  cookies.set(SESSION_COOKIE_NAME, "", {
    ...SESSION_COOKIE_OPTIONS,
    maxAge: 0,
    expires: new Date(0),
  });
}

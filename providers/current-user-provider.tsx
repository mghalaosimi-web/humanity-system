"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ApiError, fetchCurrentSession } from "@/lib/api-client";
import { clearStoredUser, setStoredUser, useStoredUser } from "@/lib/auth";
import type { AuthSession } from "@/types/auth";

interface CurrentUserContextValue {
  user: AuthSession | null;
  isLoading: boolean;
  hasResolved: boolean;
  refresh: () => Promise<AuthSession | null>;
}

const CurrentUserContext = createContext<CurrentUserContextValue | null>(null);

const SESSION_REFRESH_TTL_MS = 45_000;
let inFlightSessionRefresh: Promise<AuthSession | null> | null = null;
let lastSuccessfulSessionRefreshAt = 0;

function isSessionFresh(session: AuthSession | null) {
  if (!session?.issuedAt) {
    return false;
  }

  const issuedAt = new Date(session.issuedAt).getTime();
  if (!Number.isFinite(issuedAt)) {
    return false;
  }

  return Date.now() - issuedAt < SESSION_REFRESH_TTL_MS;
}

export function CurrentUserProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const storedUser = useStoredUser();
  const [isLoading, setIsLoading] = useState(true);
  const [hasResolved, setHasResolved] = useState(false);
  const user = storedUser;

  const refresh = useCallback(async (silent = false) => {
    if (silent && user && Date.now() - lastSuccessfulSessionRefreshAt < SESSION_REFRESH_TTL_MS) {
      setHasResolved(true);
      return user;
    }

    if (inFlightSessionRefresh) {
      return inFlightSessionRefresh;
    }

    if (!silent) {
      setIsLoading(true);
    }

    const maxAttempts = 3;
    let currentAttempt = 0;

    const tryFetch = async (): Promise<AuthSession | null> => {
      currentAttempt++;
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);
        const session = await fetchCurrentSession({ signal: controller.signal });
        clearTimeout(timeoutId);
        return session;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          throw error;
        }
        if (currentAttempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          return tryFetch();
        }
        throw error;
      }
    };

    inFlightSessionRefresh = (async () => {
      try {
        const session = await tryFetch();
        if (session) {
          lastSuccessfulSessionRefreshAt = Date.now();
          setStoredUser(session);
        } else {
          clearStoredUser();
        }
        return session;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          clearStoredUser();
        } else {
          console.error("Network or temporary error verifying session:", error);
          if (typeof window !== "undefined") {
            window.dispatchEvent(
              new CustomEvent("session-error", {
                detail:
                  "تعذر التحقق من الجلسة بسبب مشكلة في الاتصال، أعد المحاولة.",
              }),
            );
          }
        }
        return null;
      } finally {
        setIsLoading(false);
        setHasResolved(true);
        inFlightSessionRefresh = null;
      }
    })();

    return inFlightSessionRefresh;
  }, [user]);

  useEffect(() => {
    if (storedUser) {
      setIsLoading(false);
      setHasResolved(true);
      if (!isSessionFresh(storedUser)) {
        void refresh(true);
      }
      return;
    }

    void refresh();
  }, [refresh, storedUser]);

  useEffect(() => {
    const handleFocus = () => {
      void refresh(true);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refresh(true);
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refresh]);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      hasResolved,
      refresh,
    }),
    [hasResolved, isLoading, refresh, user],
  );

  return (
    <CurrentUserContext.Provider value={value}>
      {children}
    </CurrentUserContext.Provider>
  );
}

export function useCurrentUser() {
  const context = useContext(CurrentUserContext);

  if (!context) {
    throw new Error("useCurrentUser must be used within CurrentUserProvider.");
  }

  return context;
}

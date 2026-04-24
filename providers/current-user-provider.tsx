"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { fetchCurrentSession } from "@/lib/api-client";
import { clearStoredUser, setStoredUser, useStoredUser } from "@/lib/auth";
import type { AuthSession } from "@/types/auth";

interface CurrentUserContextValue {
  user: AuthSession | null;
  isLoading: boolean;
  hasResolved: boolean;
  refresh: () => Promise<AuthSession | null>;
}

const CurrentUserContext = createContext<CurrentUserContextValue | null>(null);

export function CurrentUserProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const storedUser = useStoredUser();
  const [isLoading, setIsLoading] = useState(true);
  const [hasResolved, setHasResolved] = useState(false);
  const user = storedUser;

  const refresh = useCallback(async () => {
    setIsLoading(true);

    try {
      const session = await fetchCurrentSession();
      setStoredUser(session);
      return session;
    } catch {
      clearStoredUser();
      return null;
    } finally {
      setIsLoading(false);
      setHasResolved(true);
    }
  }, []);

  useEffect(() => {
    let active = true;

    void fetchCurrentSession()
      .then((session) => {
        if (!active) {
          return;
        }

        setStoredUser(session);
      })
      .catch(() => {
        if (!active) {
          return;
        }

        clearStoredUser();
      })
      .finally(() => {
        if (!active) {
          return;
        }

        setIsLoading(false);
        setHasResolved(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleFocus = () => {
      void refresh();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refresh();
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

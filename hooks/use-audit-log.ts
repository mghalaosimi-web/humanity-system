"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchAuditLogs } from "@/lib/api-client";
import { readAuditLog, subscribeToAuditLog, writeAuditLog } from "@/lib/audit";
import type { AuditLogEntry } from "@/types/audit";

export function useAuditLog() {
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [isReady, setIsReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const serverEntries = await fetchAuditLogs();
      setEntries(serverEntries);
    } catch {
      setEntries(readAuditLog());
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setEntries(readAuditLog());
      void refresh();
    }, 0);

    const unsubscribe = subscribeToAuditLog(() => {
      void refresh();
    });

    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [refresh]);

  const clearAuditLog = () => {
    writeAuditLog([]);
    setEntries([]);
  };

  return { entries, isReady, clearAuditLog, refresh };
}

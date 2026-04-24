"use client";

import { useEffect, useState } from "react";

export function useLocalRecords<T extends { id: number }>(
  storageKey: string,
  initialRecords: T[],
) {
  const [records, setRecords] = useState<T[]>(initialRecords);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    window.setTimeout(() => {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        try {
          setRecords(JSON.parse(raw) as T[]);
        } catch {
          window.localStorage.removeItem(storageKey);
        }
      }
      setIsReady(true);
    }, 0);
  }, [storageKey]);

  const persist = (nextRecords: T[]) => {
    setRecords(nextRecords);
    window.localStorage.setItem(storageKey, JSON.stringify(nextRecords));
  };

  const createRecord = (record: Omit<T, "id"> & { id?: number }) => {
    const nextRecord = { ...record, id: record.id ?? Date.now() } as T;
    persist([nextRecord, ...records]);
    return nextRecord;
  };

  const updateRecord = (id: number, record: T) => {
    persist(records.map((item) => (item.id === id ? record : item)));
  };

  const deleteRecord = (id: number) => {
    persist(records.filter((item) => item.id !== id));
  };

  return {
    records,
    isReady,
    setRecords: persist,
    createRecord,
    updateRecord,
    deleteRecord,
  };
}

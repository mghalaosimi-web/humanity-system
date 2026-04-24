"use client";

import { useEffect, useState } from "react";

interface UseRemoteRecordsOptions<T extends { id: number }> {
  fetchRecords: () => Promise<T[]>;
  createRecord: (record: Omit<T, "id">) => Promise<T>;
  updateRecord: (id: number, record: Record<string, unknown>) => Promise<T>;
  deleteRecord: (id: number) => Promise<{ ok: boolean }>;
}

export function useRemoteRecords<T extends { id: number }>(
  options: UseRemoteRecordsOptions<T>,
) {
  const [records, setRecords] = useState<T[]>([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const nextRecords = await options.fetchRecords();
      if (!active) {
        return;
      }

      setRecords(nextRecords);
      setIsReady(true);
    };

    void load();

    return () => {
      active = false;
    };
  }, [options]);

  const createRecord = async (record: Omit<T, "id">) => {
    const createdRecord = await options.createRecord(record);
    setRecords((current) => [createdRecord, ...current]);
    return createdRecord;
  };

  const updateRecord = async (id: number, record: Record<string, unknown>) => {
    const updatedRecord = await options.updateRecord(id, record);
    setRecords((current) =>
      current.map((item) => (item.id === id ? updatedRecord : item)),
    );
    return updatedRecord;
  };

  const deleteRecord = async (id: number) => {
    const result = await options.deleteRecord(id);
    setRecords((current) => current.filter((item) => item.id !== id));
    return result;
  };

  const refresh = async () => {
    const nextRecords = await options.fetchRecords();
    setRecords(nextRecords);
    setIsReady(true);
  };

  return {
    records,
    isReady,
    setRecords,
    createRecord,
    updateRecord,
    deleteRecord,
    refresh,
  };
}

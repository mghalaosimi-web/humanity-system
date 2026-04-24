"use client";

import { useEffect, useState } from "react";
import {
  createAttachment,
  deleteAttachment,
  fetchAttachments,
} from "@/lib/api-client";
import type { AttachmentEntityType, AttachmentRecord } from "@/types/attachment";

export function useAttachmentsData(entityType?: AttachmentEntityType, entityId?: number) {
  const [records, setRecords] = useState<AttachmentRecord[]>([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const nextRecords = await fetchAttachments(entityType, entityId);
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
  }, [entityId, entityType]);

  const addRecord = async (record: Omit<AttachmentRecord, "id" | "createdAt">) => {
    const createdRecord = await createAttachment(record);
    setRecords((current) => [createdRecord, ...current]);
    return createdRecord;
  };

  const removeRecord = async (id: number) => {
    await deleteAttachment(id);
    setRecords((current) => current.filter((item) => item.id !== id));
  };

  return {
    records,
    isReady,
    addRecord,
    removeRecord,
  };
}

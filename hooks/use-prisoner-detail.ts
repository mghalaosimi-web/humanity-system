"use client";

import { useEffect, useState } from "react";
import {
  fetchPrisonerById,
  fetchPrisonerCases,
  fetchPrisonerTransactions,
  fetchPrisonerContributions,
  fetchPrisonerAttachments,
  fetchPrisonerLogs,
  fetchSupporters,
  createPrisonerCase,
  createPrisonerTransaction,
  createPrisonerContribution,
  createPrisonerAttachment,
  createPrisonerLog,
} from "@/lib/api-client";
import type {
  PrisonerRecord,
  PrisonerCaseRecord,
  PrisonerTransactionRecord,
  SupporterContributionRecord,
  PrisonerAttachmentRecord,
  PrisonerLogRecord,
  SupporterRecord,
} from "@/types/prisoner";

export function usePrisonerDetail(id: number) {
  const [prisoner, setPrisoner] = useState<PrisonerRecord | null>(null);
  const [cases, setCases] = useState<PrisonerCaseRecord[]>([]);
  const [transactions, setTransactions] = useState<PrisonerTransactionRecord[]>([]);
  const [contributions, setContributions] = useState<SupporterContributionRecord[]>([]);
  const [attachments, setAttachments] = useState<PrisonerAttachmentRecord[]>([]);
  const [logs, setLogs] = useState<PrisonerLogRecord[]>([]);
  const [supporters, setSupporters] = useState<SupporterRecord[]>([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const [p, c, t, ct, a, l, s] = await Promise.all([
          fetchPrisonerById(id),
          fetchPrisonerCases(id),
          fetchPrisonerTransactions(id),
          fetchPrisonerContributions(id),
          fetchPrisonerAttachments(id),
          fetchPrisonerLogs(id),
          fetchSupporters(),
        ]);
        if (!active) return;
        setPrisoner(p);
        setCases(c);
        setTransactions(t);
        setContributions(ct);
        setAttachments(a);
        setLogs(l);
        setSupporters(s);
      } catch (error) {
        console.error("Error loading prisoner detail:", error);
      } finally {
        if (active) setIsReady(true);
      }
    };

    void load();
    return () => { active = false; };
  }, [id]);

  const addCase = async (payload: Record<string, unknown>) => {
    const created = await createPrisonerCase(id, payload);
    setCases((prev) => [created, ...prev]);
    return created;
  };

  const addTransaction = async (payload: Record<string, unknown>) => {
    const created = await createPrisonerTransaction(id, payload);
    setTransactions((prev) => [created, ...prev]);
    return created;
  };

  const addContribution = async (payload: Record<string, unknown>) => {
    const created = await createPrisonerContribution(id, payload);
    setContributions((prev) => [created, ...prev]);
    return created;
  };

  const addAttachment = async (payload: Record<string, unknown>) => {
    const created = await createPrisonerAttachment(id, payload);
    setAttachments((prev) => [created, ...prev]);
    return created;
  };

  const addLog = async (payload: Record<string, unknown>) => {
    const created = await createPrisonerLog(id, payload);
    setLogs((prev) => [created, ...prev]);
    return created;
  };

  const refresh = async () => {
    const p = await fetchPrisonerById(id);
    setPrisoner(p);
  };

  return {
    prisoner,
    cases,
    transactions,
    contributions,
    attachments,
    logs,
    supporters,
    isReady,
    addCase,
    addTransaction,
    addContribution,
    addAttachment,
    addLog,
    refresh,
  };
}

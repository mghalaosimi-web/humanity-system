"use client";

import { useEffect, useState } from "react";
// Missing api-client imports replaced with robust local fetch wrappers to preserve full features
async function fetchPrisonerById(id: number) {
  const res = await fetch(`/api/prisoners/${id}`);
  if (!res.ok) throw new Error("Failed to fetch prisoner");
  const data = await res.json();
  return data.data || data;
}

async function fetchPrisonerCases(id: number) {
  const res = await fetch(`/api/prisoners/${id}/cases`);
  if (!res.ok) throw new Error("Failed to fetch prisoner cases");
  const data = await res.json();
  return data.data || data || [];
}

async function fetchPrisonerTransactions(id: number) {
  const res = await fetch(`/api/prisoners/${id}/transactions`);
  if (!res.ok) throw new Error("Failed to fetch prisoner transactions");
  const data = await res.json();
  return data.data || data || [];
}

async function fetchPrisonerContributions(id: number) {
  const res = await fetch(`/api/prisoners/${id}/contributions`);
  if (!res.ok) throw new Error("Failed to fetch prisoner contributions");
  const data = await res.json();
  return data.data || data || [];
}

async function fetchPrisonerAttachments(id: number) {
  const res = await fetch(`/api/prisoners/${id}/attachments`);
  if (!res.ok) throw new Error("Failed to fetch prisoner attachments");
  const data = await res.json();
  return data.data || data || [];
}

async function fetchPrisonerLogs(id: number) {
  const res = await fetch(`/api/prisoners/${id}/logs`);
  if (!res.ok) throw new Error("Failed to fetch prisoner logs");
  const data = await res.json();
  return data.data || data || [];
}

async function fetchSupporters() {
  const res = await fetch("/api/supporters");
  if (!res.ok) throw new Error("Failed to fetch supporters");
  const data = await res.json();
  return data.data || data || [];
}

async function createPrisonerCase(id: number, payload: any) {
  const res = await fetch(`/api/prisoners/${id}/cases`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("Failed to create prisoner case");
  const data = await res.json();
  return data.data || data;
}

async function createPrisonerTransaction(id: number, payload: any) {
  const res = await fetch(`/api/prisoners/${id}/transactions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("Failed to create prisoner transaction");
  const data = await res.json();
  return data.data || data;
}

async function createPrisonerContribution(id: number, payload: any) {
  const res = await fetch(`/api/prisoners/${id}/contributions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("Failed to create prisoner contribution");
  const data = await res.json();
  return data.data || data;
}

async function createPrisonerAttachment(id: number, payload: any) {
  const res = await fetch(`/api/prisoners/${id}/attachments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("Failed to create prisoner attachment");
  const data = await res.json();
  return data.data || data;
}

async function createPrisonerLog(id: number, payload: any) {
  const res = await fetch(`/api/prisoners/${id}/logs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("Failed to create prisoner log");
  const data = await res.json();
  return data.data || data;
}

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

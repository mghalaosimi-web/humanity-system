"use client";

import { useCallback, useEffect, useState } from "react";
import ConversationThread from "@/components/chat/conversation-thread";
import { useCurrentUser } from "@/providers/current-user-provider";

type CaseConversation = {
  id: number;
  name: string | null;
};

export default function CaseChatPanel({
  caseId,
}: {
  caseId: number;
}) {
  const { user } = useCurrentUser();
  const [conversation, setConversation] = useState<CaseConversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const fetchConversation = useCallback(async () => {
    const response = await fetch(`/api/chat/conversations?caseId=${caseId}`, {
      cache: "no-store",
    });
    const payload = (await response.json()) as {
      data?: CaseConversation[];
      error?: string;
    };

    if (!response.ok) {
      throw new Error(payload.error || "فشل تحميل محادثة الحالة");
    }

    setConversation(payload.data?.[0] ?? null);
  }, [caseId]);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void (async () => {
        try {
          setError("");
          await fetchConversation();
        } catch (err) {
          setError(err instanceof Error ? err.message : "فشل تحميل محادثة الحالة");
        } finally {
          setLoading(false);
        }
      })();
    }, 0);

    return () => window.clearTimeout(timerId);
  }, [fetchConversation]);

  const handleCreateCaseConversation = useCallback(async () => {
    setCreating(true);
    setError("");

    try {
      const response = await fetch("/api/chat/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "case",
          caseId,
        }),
      });

      const payload = (await response.json()) as {
        data?: CaseConversation;
        error?: string;
      };

      if (!response.ok || !payload.data) {
        throw new Error(payload.error || "فشل إنشاء محادثة الحالة");
      }

      setConversation(payload.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل إنشاء محادثة الحالة");
    } finally {
      setCreating(false);
    }
  }, [caseId]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-6 text-center text-sm text-[var(--text-muted)]">
        جارٍ تحميل محادثة الحالة...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      ) : null}

      {!conversation ? (
        <div className="rounded-[2rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-6">
          <h3 className="text-lg font-black">محادثة الحالة</h3>
          <p className="mt-2 text-sm leading-7 text-[var(--text-muted)]">
            أنشئ مساحة نقاش خاصة بهذه الحالة ليظهرها النظام فقط للمشاركين المرتبطين بها.
          </p>
          <button
            type="button"
            onClick={() => void handleCreateCaseConversation()}
            disabled={creating}
            className="accent-button mt-4 rounded-2xl px-5 py-3 font-black disabled:opacity-50"
          >
            {creating ? "جارٍ الإنشاء..." : "إنشاء محادثة الحالة"}
          </button>
        </div>
      ) : (
        <ConversationThread
          conversationId={conversation.id}
          conversationName={conversation.name}
          currentUserId={user?.id}
          emptyLabel="لا توجد رسائل في محادثة الحالة بعد."
          onConversationActivity={fetchConversation}
        />
      )}
    </div>
  );
}

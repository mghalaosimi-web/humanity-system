"use client";

import { useCallback, useEffect, useState } from "react";
import ConfirmDialog from "@/components/feedback/confirm-dialog";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";

type DeviceRecord = {
  id: number;
  deviceName: string;
  browser: string | null;
  os: string | null;
  ipAddress: string | null;
  trusted: boolean;
  passkeyBound: boolean;
  lastSeenAt: string;
  revokedAt: string | null;
  createdAt: string;
  activeSessionCount: number;
  isCurrent: boolean;
  hasCurrentSession: boolean;
};

type PendingAction =
  | { type: "revoke"; device: DeviceRecord }
  | { type: "delete"; device: DeviceRecord }
  | null;

function formatDate(iso: string | null) {
  if (!iso) return "غير متوفر";
  return new Date(iso).toLocaleString("ar-SA", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="shrink-0 text-xs text-[var(--text-muted)]">{value}</span>
      <span className="text-xs font-bold text-[var(--text-soft)]">{label}</span>
    </div>
  );
}

function Badge({
  label,
  tone,
}: {
  label: string;
  tone: "accent" | "success" | "danger" | "muted";
}) {
  const toneClass =
    tone === "success"
      ? "border-emerald-400/20 bg-emerald-500/15 text-emerald-300"
      : tone === "danger"
        ? "border-rose-400/20 bg-rose-500/15 text-rose-300"
        : tone === "accent"
          ? "border-[#4FD8FF]/20 bg-[#4FD8FF]/10 text-[#82E7FF]"
          : "border-white/10 bg-white/8 text-[var(--text-soft)]";

  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-black ${toneClass}`}>
      {label}
    </span>
  );
}

function DeviceCard({
  device,
  busyId,
  onTrust,
  onRevoke,
  onDelete,
}: {
  device: DeviceRecord;
  busyId: number | null;
  onTrust: (device: DeviceRecord) => void;
  onRevoke: (device: DeviceRecord) => void;
  onDelete: (device: DeviceRecord) => void;
}) {
  const isBusy = busyId === device.id;
  const preventMutation = device.isCurrent || device.hasCurrentSession;

  return (
    <div
      className={`rounded-[1.2rem] border p-4 ${
        device.isCurrent
          ? "border-[#4FD8FF]/25 bg-[#4FD8FF]/6 shadow-[0_0_0_1px_rgba(79,216,255,0.08)]"
          : "border-white/8 bg-white/[0.025]"
      }`}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-3 text-right">
          <div className="flex flex-wrap items-center justify-end gap-2">
            {device.isCurrent ? <Badge label="الجهاز الحالي" tone="accent" /> : null}
            {device.trusted ? <Badge label="موثوق" tone="success" /> : <Badge label="غير موثوق" tone="muted" />}
            {device.passkeyBound ? <Badge label="مرتبط بمفتاح مرور" tone="accent" /> : <Badge label="بدون Passkey" tone="muted" />}
            {device.revokedAt ? <Badge label="مُبطَل" tone="danger" /> : null}
          </div>

          <div>
            <h2 className="text-base font-black text-[var(--text-primary)]">{device.deviceName}</h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {device.browser ?? "متصفح غير معروف"} • {device.os ?? "نظام غير معروف"}
            </p>
          </div>

          <div className="space-y-2">
            <InfoRow label="آخر ظهور" value={formatDate(device.lastSeenAt)} />
            <InfoRow label="أول تسجيل" value={formatDate(device.createdAt)} />
            <InfoRow label="عنوان IP" value={device.ipAddress ?? "غير متوفر"} />
            <InfoRow label="الجلسات النشطة" value={String(device.activeSessionCount)} />
            <InfoRow label="آخر إبطال" value={formatDate(device.revokedAt)} />
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {!device.trusted ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onTrust(device)}
              className="rounded-[0.9rem] border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs font-black text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-60"
            >
              توثيق
            </button>
          ) : null}
          <button
            type="button"
            disabled={isBusy || preventMutation}
            onClick={() => onRevoke(device)}
            className="rounded-[0.9rem] border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs font-black text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-50"
          >
            إبطال
          </button>
          <button
            type="button"
            disabled={isBusy || preventMutation}
            onClick={() => onDelete(device)}
            className="rounded-[0.9rem] border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-black text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
          >
            حذف
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DevicesPage() {
  const toast = useToast();
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const fetchDevices = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/security/devices", { cache: "no-store" });
      const payload = (await response.json().catch(() => ({}))) as { data?: DeviceRecord[]; error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "تعذر تحميل الأجهزة.");
      }
      setDevices(Array.isArray(payload.data) ? payload.data : []);
    } catch (error) {
      toast.error("خطأ", error instanceof Error ? error.message : "تعذر تحميل الأجهزة.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchDevices();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [fetchDevices]);

  async function trustDevice(device: DeviceRecord) {
    setBusyId(device.id);
    try {
      const response = await fetch(`/api/security/devices/${device.id}/trust`, { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "تعذر توثيق الجهاز.");
      }
      toast.success("تم التوثيق", "تم وضع الجهاز ضمن الأجهزة الموثوقة.");
      await fetchDevices();
    } catch (error) {
      toast.error("فشل التوثيق", error instanceof Error ? error.message : "تعذر توثيق الجهاز.");
    } finally {
      setBusyId(null);
    }
  }

  async function runPendingAction() {
    if (!pendingAction) return;

    const { device, type } = pendingAction;
    setBusyId(device.id);

    try {
      const response = await fetch(
        type === "revoke"
          ? `/api/security/devices/${device.id}/revoke`
          : `/api/security/devices/${device.id}`,
        { method: type === "revoke" ? "POST" : "DELETE" },
      );
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "تعذر تنفيذ العملية.");
      }

      toast.success(
        type === "revoke" ? "تم الإبطال" : "تم الحذف",
        type === "revoke"
          ? "تم إبطال الجهاز وإنهاء جلساته المرتبطة بأمان."
          : "تم حذف الجهاز وإنهاء جلساته المرتبطة.",
      );
      setPendingAction(null);
      await fetchDevices();
    } catch (error) {
      toast.error("فشل العملية", error instanceof Error ? error.message : "تعذر تنفيذ العملية.");
    } finally {
      setBusyId(null);
    }
  }

  const currentDevice = devices.find((device) => device.isCurrent) ?? null;
  const otherDevices = devices.filter((device) => !device.isCurrent);

  return (
    <ProtectedPage section="settings">
      <div className="page-shell space-y-3">
        <section className="hero-panel">
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-[var(--accent)]">Security</p>
          <h1 className="mt-1 text-lg font-black">إدارة الأجهزة الموثوقة</h1>
          <p className="mt-2 text-[12px] leading-6 text-[var(--text-muted)]">
            راجع الأجهزة التي استخدمت حسابك، ميّز الجهاز الحالي، ووثّق أو أبطل أو احذف أي جهاز مع إنهاء الجلسات المرتبطة به بشكل آمن.
          </p>
        </section>

        {loading ? (
          <LoadingBlock label="جارٍ تحميل الأجهزة..." />
        ) : (
          <>
            <section className="glass-panel space-y-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#4FD8FF]">Current Device</p>
                <h2 className="mt-1 text-base font-black">الجهاز الحالي</h2>
              </div>

              {currentDevice ? (
                <DeviceCard
                  device={currentDevice}
                  busyId={busyId}
                  onTrust={(device) => void trustDevice(device)}
                  onRevoke={(device) => setPendingAction({ type: "revoke", device })}
                  onDelete={(device) => setPendingAction({ type: "delete", device })}
                />
              ) : (
                <EmptyState
                  title="لم يتم التعرف على الجهاز الحالي"
                  description="إذا كان هذا الجهاز من جلسة قديمة فسيظهر تلقائيًا بعد أول تسجيل دخول جديد."
                />
              )}
            </section>

            <section className="glass-panel space-y-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.24em] text-[#F6D58A]">Known Devices</p>
                <h2 className="mt-1 text-base font-black">الأجهزة الأخرى</h2>
              </div>

              {otherDevices.length === 0 ? (
                <EmptyState
                  title="لا توجد أجهزة أخرى"
                  description="لا توجد حاليًا أجهزة إضافية مرتبطة بهذا الحساب."
                />
              ) : (
                <div className="space-y-2">
                  {otherDevices.map((device) => (
                    <DeviceCard
                      key={device.id}
                      device={device}
                      busyId={busyId}
                      onTrust={(target) => void trustDevice(target)}
                      onRevoke={(target) => setPendingAction({ type: "revoke", device: target })}
                      onDelete={(target) => setPendingAction({ type: "delete", device: target })}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingAction?.type === "revoke" ? "إبطال الجهاز" : "حذف الجهاز"}
        description={
          pendingAction?.type === "revoke"
            ? "سيتم إبطال هذا الجهاز فورًا وإنهاء جميع الجلسات المرتبطة به. هل تريد المتابعة؟"
            : "سيتم حذف هذا الجهاز من السجل وإنهاء جميع الجلسات المرتبطة به. هل تريد المتابعة؟"
        }
        confirmLabel={pendingAction?.type === "revoke" ? "إبطال الجهاز" : "حذف الجهاز"}
        loading={pendingAction ? busyId === pendingAction.device.id : false}
        tone="danger"
        onCancel={() => setPendingAction(null)}
        onConfirm={() => void runPendingAction()}
      />
    </ProtectedPage>
  );
}

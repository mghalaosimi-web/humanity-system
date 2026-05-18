"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/feedback/toast-provider";
import PasskeyRegisterButton from "@/components/PasskeyRegisterButton";

type DeviceRecord = {
  id: number;
  name?: string | null;
  transports?: string[] | null;
  createdAt: string;
  lastUsedAt?: string | null;
  trusted?: boolean;
  revoked?: boolean;
};

export default function PasskeyDevicesList() {
  const toast = useToast();
  const [devices, setDevices] = useState<DeviceRecord[] | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchDevices = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch("/api/webauthn/credentials", { cache: "no-store" });
      if (!resp.ok) throw new Error("تعذر جلب الأجهزة");
      const payload = (await resp.json()) as { data: DeviceRecord[] };
      setDevices(Array.isArray(payload.data) ? payload.data : []);
    } catch (err) {
      console.error("fetchDevices", err);
      toast.error("خطأ", err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional: async fetch on mount
    void fetchDevices();
  }, [fetchDevices]);

  async function revokeDevice(id: number) {
    try {
      const resp = await fetch(`/api/webauthn/credentials/${id}`, { method: "DELETE" });
      if (!resp.ok) throw new Error("فشل عملية الإلغاء");
      toast.success("تم الإلغاء", "تم إلغاء تسجيل الجهاز.");
      await fetchDevices();
    } catch (err) {
      console.error("revokeDevice", err);
      toast.error("فشل الإلغاء", err instanceof Error ? err.message : String(err));
    }
  }

  if (loading) return <div className="p-4">جاري التحميل...</div>;
  if (!devices || devices.length === 0)
    return (
      <div className="rounded-[1rem] border border-white/10 bg-white/[0.02] p-4 text-right">
        <h3 className="text-sm font-black">البصمة ومفاتيح المرور</h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">لا توجد أجهزة مسجلة بعد.</p>
        <div className="mt-3">
          <PasskeyRegisterButton onRegistered={fetchDevices} />
        </div>
      </div>
    );

  return (
    <div className="space-y-3">
      <div className="rounded-[1rem] border border-white/10 bg-white/[0.02] p-4 text-right">
        <h3 className="text-sm font-black">البصمة ومفاتيح المرور</h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">لا يتم حفظ البصمة نفسها، يتم حفظ مفتاح عام آمن فقط.</p>
        <div className="mt-3">
          <PasskeyRegisterButton onRegistered={fetchDevices} />
        </div>
      </div>

      <div className="grid gap-3">
        {devices.map((d) => (
          <div key={d.id} className="rounded-[1rem] border border-white/10 bg-white/[0.02] p-4 text-right flex items-center justify-between">
            <div className="min-w-0">
              <div className="text-sm font-black">{d.name ?? "جهاز غير مسمى"}</div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">تاريخ التسجيل: {new Date(d.createdAt).toLocaleString()}</div>
              {d.lastUsedAt ? <div className="mt-1 text-xs text-[var(--text-muted)]">آخر استخدام: {new Date(d.lastUsedAt).toLocaleString()}</div> : null}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => revokeDevice(d.id)} className="rounded-md border px-3 py-2 text-sm font-black text-rose-400">
                إلغاء التسجيل
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

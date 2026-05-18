"use client";

import { useState } from "react";
import { useToast } from "@/components/feedback/toast-provider";

// Note: @simplewebauthn/browser must be installed in the project for this component to work
// The component calls /api/webauthn/register/begin and /api/webauthn/register/finish

export default function PasskeyRegisterButton({ onRegistered }: { onRegistered?: () => void }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    if (!window.PublicKeyCredential) {
      toast.error("جهاز غير مدعوم", "المتصفح الحالي لا يدعم Passkeys / WebAuthn.");
      return;
    }

    setLoading(true);
    try {
      const beginResp = await fetch("/api/webauthn/register/begin", { method: "POST" });
      if (!beginResp.ok) {
        const payload = await beginResp.json().catch(() => ({}));
        throw new Error(payload.error || "فشل بدء التسجيل");
      }

      const options = await beginResp.json();

      // dynamic import to avoid build error if package missing at build time
      const { startRegistration } = await import("@simplewebauthn/browser");

      const attestation = await startRegistration(options);

      const finishResp = await fetch("/api/webauthn/register/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(attestation),
      });

      if (!finishResp.ok) {
        const payload = await finishResp.json().catch(() => ({}));
        throw new Error(payload.error || "فشل إنهاء التسجيل");
      }

      toast.success("تم التسجيل", "تم تسجيل الجهاز بنجاح.");
      onRegistered?.();
    } catch (err) {
      console.error("PasskeyRegister error", err);
      toast.error("خطأ في التسجيل", err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleRegister}
      className="w-full rounded-[1rem] border border-[var(--accent)]/20 bg-[var(--accent)]/10 px-4 py-3 text-sm font-black text-[var(--text-primary)] disabled:opacity-50"
      disabled={loading}
    >
      {loading ? "جاري التسجيل..." : "إضافة بصمة / Passkey"}
    </button>
  );
}

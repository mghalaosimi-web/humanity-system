"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/feedback/toast-provider";

interface CaseStatusActionsProps {
  caseId: number;
  currentStatus: string;
}

export default function CaseStatusActions({ caseId, currentStatus }: CaseStatusActionsProps) {
  const router = useRouter();
  const toast = useToast();
  const [isClosing, setIsClosing] = useState(false);

  if (currentStatus === "مغلق") {
    return null; // Button is hidden if already closed, but we can also display a label if needed
  }

  const handleCloseCase = async () => {
    if (!window.confirm("هل أنت متأكد من إغلاق هذا الملف؟ لا يمكن التراجع عن هذا الإجراء.")) {
      return;
    }

    setIsClosing(true);
    try {
      const res = await fetch(`/api/patient-cases/${caseId}/close`, {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "حدث خطأ أثناء إغلاق الملف");
      }

      toast.success("تم إغلاق الملف", "تم إغلاق الملف بنجاح وتحديث حالته.");
      router.refresh();
    } catch (error: any) {
      toast.error("فشل الإغلاق", error.message);
    } finally {
      setIsClosing(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCloseCase}
      disabled={isClosing}
      className="inline-flex items-center justify-center rounded-2xl bg-red-600 px-4 py-2 text-sm font-black text-white transition-colors hover:bg-red-700 disabled:opacity-50"
    >
      {isClosing ? "جاري الإغلاق..." : "إغلاق الملف"}
    </button>
  );
}

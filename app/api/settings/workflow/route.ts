import { NextRequest, NextResponse } from "next/server";
import { getSystemSettings } from "@/lib/services/system-settings";
import { requireAuth } from "@/lib/guards";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const user = await requireAuth(request).catch(() => null);
  if (!user || user instanceof NextResponse) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const limits = await getSystemSettings([
      "max_expense_without_approval",
      "max_pharmacy_quantity",
      "allow_delete_patient",
      "allow_over_spending"
    ]);

    // Provide default values if not configured yet
    return NextResponse.json({
      data: {
        max_expense_without_approval: limits.max_expense_without_approval ?? 50000,
        max_pharmacy_quantity: limits.max_pharmacy_quantity ?? 5,
        allow_delete_patient: limits.allow_delete_patient ?? false,
        allow_over_spending: limits.allow_over_spending ?? false,
      }
    });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch workflow settings" }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

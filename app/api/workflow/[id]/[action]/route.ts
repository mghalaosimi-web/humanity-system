import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { resolveWorkflow } from "@/lib/workflow-server";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; action: string }> }
) {
  const resolvedParams = await params;
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Only manager or owner
  if (user.role !== "مدير النظام" && user.role !== "مالك النظام" && user.role !== "نائب المدير") {
    return NextResponse.json({ error: "لا تملك صلاحية البت في الطلبات" }, { status: 403 });
  }

  const id = parseInt(resolvedParams.id);
  const action = resolvedParams.action; // 'approve' or 'reject'

  if (action !== "approve" && action !== "reject") {
    return NextResponse.json({ error: "مسار غير صالح" }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const note = body.resolutionNote || (action === "approve" ? "تم الاعتماد" : "تم الرفض");

    const event = await resolveWorkflow(id, user, action === "approve" ? "approved" : "rejected", note);

    return NextResponse.json({ data: event, message: `تم ${action === "approve" ? "الموافقة" : "الرفض"} بنجاح` });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ error: err.message || "فشل معالجة الطلب" }, { status: 500 });
  }
}

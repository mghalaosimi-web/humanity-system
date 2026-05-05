import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  let actor = await requireApiAccess(request, "cases", "read").catch(() => null);
  if (actor instanceof NextResponse) {
    const actor2 = await requireApiAccess(request, "finance", "read").catch(() => null);
    if (actor2 instanceof NextResponse) return actor2;
  }

  try {
    const caseId = parseInt(resolvedParams.id);
    const patientCase = await prisma.patientCase.findUnique({
      where: { id: caseId },
      include: {
        approvals: { where: { status: "نشط" } },
        expenses: true,
      }
    });

    if (!patientCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const totalApproved = patientCase.approvals.reduce((sum, a) => sum + (a.amount || 0), 0);
    const totalSpent = patientCase.expenses.reduce((sum, e) => sum + (e.total || 0), 0);
    const remaining = totalApproved - totalSpent;
    const surplus = remaining > 0 ? remaining : 0;
    
    let financialStatus = "نشط";
    if (totalApproved === 0) financialStatus = "لم يبدأ";
    else if (patientCase.approvals.some(a => !a.hasLimit)) financialStatus = "مفتوح";
    else if (totalSpent >= totalApproved) financialStatus = "تجاوز السقف";
    else if (totalSpent >= totalApproved * 0.8) financialStatus = "قريب من الانتهاء";

    return NextResponse.json({
      data: {
        totalApproved,
        totalSpent,
        remaining,
        surplus,
        financialStatus
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch financial summary" }, { status: 500 });
  }
}

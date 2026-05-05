import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  // Allow finance or cases read
  const actor = await requireApiAccess(request, "finance", "read").catch(() => null);
  if (actor instanceof NextResponse) {
    const actor2 = await requireApiAccess(request, "cases", "read");
    if (actor2 instanceof NextResponse) return actor2;
  }

  try {
    const [totalApprovedAggr, totalSpentAggr, approvals, expenses] = await Promise.all([
      prisma.patientCaseApproval.aggregate({
        _sum: { amount: true },
        where: { status: "نشط" }
      }),
      prisma.patientCaseExpense.aggregate({
        _sum: { total: true }
      }),
      prisma.patientCaseApproval.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { patientCase: { include: { patient: true } } }
      }),
      prisma.patientCaseExpense.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { patientCase: { include: { patient: true } } }
      })
    ]);

    const totalApproved = totalApprovedAggr._sum.amount || 0;
    const totalSpent = totalSpentAggr._sum.total || 0;
    const remaining = totalApproved - totalSpent;

    // Calculate Alerts
    const warningCases = await prisma.patientCase.findMany({
      where: {
        OR: [
          { status: "نشط" },
          { status: "قريب من الانتهاء" }
        ]
      },
      include: { patient: true, approvals: { where: { status: "نشط" } }, expenses: true },
      take: 20
    });

    const alerts = warningCases.map(c => {
      const totalApproved = c.approvals.reduce((sum, a) => sum + (a.amount || 0), 0);
      const totalSpent = c.expenses.reduce((sum, e) => sum + (e.total || 0), 0);
      
      if (totalApproved > 0) {
        if (totalSpent >= totalApproved) return { type: "danger", message: `الحالة تجاوزت السقف المعتمد`, case: c.patient?.fullName, id: c.id };
        if (totalSpent >= totalApproved * 0.8) return { type: "warning", message: `الحالة وصلت 80% من السقف`, case: c.patient?.fullName, id: c.id };
      }
      return null;
    }).filter(a => a !== null);

    return NextResponse.json({
      data: {
        totalApproved,
        totalSpent,
        remaining,
        recentApprovals: approvals,
        recentExpenses: expenses,
        alerts
      }
    });
  } catch (error: any) {
    console.error("Error fetching finance summary:", error);
    return NextResponse.json({ error: "Failed to fetch finance summary" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import {
  buildDateRangeFilter,
  getCaseFinancialStatus,
  isCaseClosedStatus,
  isCaseOpenStatus,
  resolveReportPeriod,
} from "@/lib/reports";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const reportsActor = await requireApiAccess(request, "reports", "read").catch(() => null);
  if (reportsActor instanceof NextResponse) {
    return reportsActor;
  }
  const patientActor = await requireApiAccess(request, "patients", "read").catch(() => null);
  if (patientActor instanceof NextResponse) {
    return patientActor;
  }
  const range = resolveReportPeriod(new URL(request.url).searchParams);
  const caseDateFilter = buildDateRangeFilter("createdAt", range);
  try {
    const [patientCount, cases, approvals] = await Promise.all([
      prisma.patient.count({
        where: caseDateFilter,
      }),
      prisma.patientCase.findMany({
        where: caseDateFilter,
        select: {
          id: true,
          patientId: true,
          status: true,
          caseType: true,
          hospital: true,
          approvedAmount: true,
          spentAmount: true,
          remainingAmount: true,
          patient: {
            select: {
              fullName: true,
            },
          },
        },
        orderBy: { spentAmount: "desc" },
        take: 200,
      }),
      prisma.patientCaseApproval.findMany({
        where: {
          ...buildDateRangeFilter("createdAt", range),
          status: { not: "ملغي" },
        },
        select: {
          caseId: true,
          hasLimit: true,
          type: true,
        },
      }),
    ]);

    const approvalMap = new Map<number, boolean>();
    approvals.forEach((approval) => {
      const hasOpenApproval = !approval.hasLimit || String(approval.type || "").includes("مفتوح");
      if (hasOpenApproval) {
        approvalMap.set(approval.caseId, true);
      }
    });

    const openCases = cases.filter((item) => isCaseOpenStatus(item.status)).length;
    const closedCases = cases.filter((item) => isCaseClosedStatus(item.status)).length;

    const enrichedCases = cases.map((item) => ({
      id: item.id,
      patientId: item.patientId,
      patientName: item.patient.fullName,
      caseType: item.caseType,
      hospital: item.hospital,
      approvedAmount: item.approvedAmount,
      spentAmount: item.spentAmount,
      remainingAmount: item.remainingAmount,
      status: item.status,
      financialStatus: getCaseFinancialStatus({
        approved: item.approvedAmount,
        spent: item.spentAmount,
        hasOpenApproval: approvalMap.get(item.id) || false,
      }),
    }));

    return jsonUtf8({
      data: {
        period: range,
        totals: {
          patients: patientCount,
          cases: cases.length,
          openCases,
          closedCases,
          underTreatment: enrichedCases.filter((item) => item.financialStatus === "تحت العلاج").length,
          nearLimit: enrichedCases.filter((item) => item.financialStatus === "قريب من الانتهاء").length,
          overLimit: enrichedCases.filter((item) => item.financialStatus === "تجاوز السقف").length,
        },
        topCostCases: enrichedCases
          .slice()
          .sort((a, b) => b.spentAmount - a.spentAmount)
          .slice(0, 10),
        nearLimitCases: enrichedCases.filter((item) => item.financialStatus === "قريب من الانتهاء").slice(0, 10),
        overLimitCases: enrichedCases.filter((item) => item.financialStatus === "تجاوز السقف").slice(0, 10),
      },
    });
  } catch (error) {
    console.error("Patients report failed:", error);
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "Failed to fetch patients report" },
      { status: 500 },
    );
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

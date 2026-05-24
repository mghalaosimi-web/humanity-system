import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { buildDateRangeFilter, resolveReportPeriod } from "@/lib/reports";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const reportsActor = await requireApiAccess(request, "reports", "read").catch(() => null);
  if (reportsActor instanceof NextResponse) {
    return reportsActor;
  }
  const financeActor = await requireApiAccess(request, "finance", "read").catch(() => null);
  if (financeActor instanceof NextResponse) {
    return financeActor;
  }
  const range = resolveReportPeriod(new URL(request.url).searchParams);
  const approvalWhere = {
    ...buildDateRangeFilter("createdAt", range),
    status: { not: "ملغي" },
  };
  const expenseWhere = buildDateRangeFilter("createdAt", range);
  try {
    const [
      approvalsAggregate,
      expensesAggregate,
      topCaseGroups,
      patientExpenseTransactions,
      latestTransactions,
    ] = await Promise.all([
      prisma.patientCaseApproval.aggregate({
        where: approvalWhere,
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.patientCaseExpense.aggregate({
        where: expenseWhere,
        _sum: { total: true },
        _count: { id: true },
      }),
      prisma.patientCaseExpense.groupBy({
        by: ["caseId"],
        where: expenseWhere,
        _sum: { total: true },
        orderBy: {
          _sum: { total: "desc" },
        },
        take: 10,
      }),
      prisma.financialTransaction.findMany({
        where: {
          ...buildDateRangeFilter("date", range),
          entityType: "patient_case_expense",
        },
        select: {
          id: true,
          amount: true,
          accountId: true,
          costCenterId: true,
        },
      }),
      prisma.financialTransaction.findMany({
        where: {
          ...buildDateRangeFilter("date", range),
          entityType: "patient_case_expense",
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 12,
        select: {
          id: true,
          amount: true,
          date: true,
          notes: true,
          entityId: true,
          account: {
            select: {
              code: true,
              name: true,
            },
          },
          costCenter: {
            select: {
              code: true,
              name: true,
            },
          },
        },
      }),
    ]);

    const accountIds = [...new Set(patientExpenseTransactions.map((item) => item.accountId))];
    const costCenterIds = [...new Set(patientExpenseTransactions.map((item) => item.costCenterId).filter(Boolean))] as number[];

    const [accounts, costCenters, expenseLinks, topCases] = await Promise.all([
      accountIds.length
        ? prisma.account.findMany({
            where: { id: { in: accountIds } },
            select: { id: true, code: true, name: true },
          })
        : Promise.resolve([]),
      costCenterIds.length
        ? prisma.costCenter.findMany({
            where: { id: { in: costCenterIds } },
            select: { id: true, code: true, name: true },
          })
        : Promise.resolve([]),
      latestTransactions.length
        ? prisma.patientCaseExpense.findMany({
            where: {
              id: {
                in: latestTransactions
                  .map((item) => item.entityId)
                  .filter((value): value is number => typeof value === "number"),
              },
            },
            select: {
              id: true,
              caseId: true,
              patientCase: {
                select: {
                  patientId: true,
                  patient: {
                    select: {
                      fullName: true,
                    },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),
      topCaseGroups.length
        ? prisma.patientCase.findMany({
            where: {
              id: {
                in: topCaseGroups.map((item) => item.caseId),
              },
            },
            select: {
              id: true,
              patientId: true,
              caseType: true,
              approvedAmount: true,
              spentAmount: true,
              remainingAmount: true,
              patient: {
                select: {
                  fullName: true,
                },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    const accountTotals = new Map<number, number>();
    const costCenterTotals = new Map<number, number>();
    patientExpenseTransactions.forEach((item) => {
      accountTotals.set(item.accountId, (accountTotals.get(item.accountId) || 0) + item.amount);
      if (item.costCenterId) {
        costCenterTotals.set(item.costCenterId, (costCenterTotals.get(item.costCenterId) || 0) + item.amount);
      }
    });

    const expenseLinkMap = new Map(expenseLinks.map((item) => [item.id, item]));
    const topCaseCostMap = new Map(topCaseGroups.map((item) => [item.caseId, Number(item._sum.total || 0)]));
    const totalApproved = Number(approvalsAggregate._sum.amount || 0);
    const totalSpent = Number(expensesAggregate._sum.total || 0);

    return jsonUtf8({
      data: {
        period: range,
        totals: {
          totalApproved,
          totalSpent,
          totalRemaining: Math.max(totalApproved - totalSpent, 0),
          totalSurplus: Math.max(totalSpent - totalApproved, 0),
          approvalCount: approvalsAggregate._count.id,
          expenseCount: expensesAggregate._count.id,
        },
        accountDistribution: accounts.map((account) => ({
          accountId: account.id,
          code: account.code,
          name: account.name,
          total: accountTotals.get(account.id) || 0,
        })),
        costCenterDistribution: costCenters.map((costCenter) => ({
          costCenterId: costCenter.id,
          code: costCenter.code,
          name: costCenter.name,
          total: costCenterTotals.get(costCenter.id) || 0,
        })),
        topCases: topCases
          .map((item) => ({
          id: item.id,
          patientId: item.patientId,
          patientName: item.patient.fullName,
          caseType: item.caseType,
          approvedAmount: item.approvedAmount,
          spentAmount: topCaseCostMap.get(item.id) || item.spentAmount,
          remainingAmount: item.remainingAmount,
        }))
          .sort((a, b) => b.spentAmount - a.spentAmount),
        recentTransactions: latestTransactions.map((item) => ({
          id: item.id,
          amount: item.amount,
          date: item.date,
          notes: item.notes,
          account: item.account,
          costCenter: item.costCenter,
          caseId: expenseLinkMap.get(item.entityId || 0)?.caseId ?? null,
          patientId: expenseLinkMap.get(item.entityId || 0)?.patientCase.patientId ?? null,
          patientName: expenseLinkMap.get(item.entityId || 0)?.patientCase.patient.fullName ?? null,
        })),
      },
    });
  } catch (error) {
    console.error("Finance report failed:", error);
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "Failed to fetch finance report" },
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

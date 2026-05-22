import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function toPositiveInt(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

function getPatientAlertStatus(approved: number, spent: number, hasOpenApproval = false) {
  if (hasOpenApproval) {
    return null;
  }

  if (approved > 0 && spent > approved) {
    return { type: "danger" as const, message: "تجاوزت هذه الحالة سقف الاعتماد." };
  }

  if (approved > 0 && spent >= approved * 0.85) {
    return { type: "warning" as const, message: "هذه الحالة قريبة من انتهاء الاعتماد." };
  }

  return null;
}

function getTransactionSection(
  entityType: string | null | undefined,
  category: string | null | undefined,
  source: string | null | undefined,
) {
  const entity = String(entityType || "").trim().toLowerCase();
  const normalizedCategory = String(category || "").trim().toLowerCase();
  const normalizedSource = String(source || "").trim().toLowerCase();

  if (entity === "direct_pharmacy_dispense") return "pharmacy";
  if (entity === "patient_case_expense") {
    if (normalizedSource === "pharmacy" || normalizedCategory.includes("medic")) {
      return "pharmacy";
    }

    if (
      normalizedCategory.includes("lab") ||
      normalizedCategory.includes("radio") ||
      normalizedCategory.includes("surg") ||
      normalizedSource === "internal"
    ) {
      return "services";
    }

    return "patients";
  }

  return "general";
}

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "finance", "read");
  if (actor instanceof NextResponse) return actor;

  const allowedRoles = ["محاسب", "مدير النظام", "مالك النظام"];
  if (!allowedRoles.includes(actor.role)) {
    return NextResponse.json({ message: "غير مصرح لك بالوصول المالي." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const transactionPage = toPositiveInt(searchParams.get("transactionPage"), 1);
    const transactionTake = Math.min(toPositiveInt(searchParams.get("transactionTake"), 8), 24);
    const transactionSection = String(searchParams.get("transactionSection") ?? "all").trim();

    const [
      patientAggregate,
      patientCases,
      patientApprovalsAggregate,
      patientExpensesByCategory,
      recentPatientExpenses,
      prisonerAggregate,
      recentPrisoners,
      directDispenseAggregate,
      externalDispenseAggregate,
      suppliesAggregate,
      allRecentTransactions,
    ] = await Promise.all([
      prisma.patientCase.aggregate({
        _sum: {
          approvedAmount: true,
          spentAmount: true,
          remainingAmount: true,
        },
      }),
      prisma.patientCase.findMany({
        orderBy: { updatedAt: "desc" },
        take: 24,
        select: {
          id: true,
          patientId: true,
          caseType: true,
          approvedAmount: true,
          spentAmount: true,
          remainingAmount: true,
          approvals: {
            where: { status: { not: "ملغي" } },
            select: {
              hasLimit: true,
              type: true,
            },
          },
          patient: {
            select: {
              fullName: true,
            },
          },
        },
      }),
      prisma.patientCaseApproval.aggregate({
        where: { status: { not: "ملغي" } },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.patientCaseExpense.groupBy({
        by: ["category"],
        _sum: { total: true },
      }),
      prisma.patientCaseExpense.findMany({
        orderBy: { createdAt: "desc" },
        take: 12,
        select: {
          id: true,
          caseId: true,
          category: true,
          description: true,
          total: true,
          quantity: true,
          source: true,
          createdAt: true,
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
          service: {
            select: {
              name: true,
            },
          },
        },
      }),
      prisma.prisoner.aggregate({
        _sum: {
          approvedAmount: true,
          usedAmount: true,
        },
        _count: { id: true },
      }),
      prisma.prisoner.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          name: true,
          approvedAmount: true,
          usedAmount: true,
        },
      }),
      prisma.directPharmacyDispense.aggregate({
        _sum: { total: true },
        _count: { id: true },
      }),
      prisma.externalTreatmentDispense.aggregate({
        _sum: { total: true },
        _count: { id: true },
      }),
      prisma.supply.aggregate({
        _sum: { price: true },
      }),
      prisma.financialTransaction.findMany({
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 120,
        select: {
          id: true,
          transactionType: true,
          amount: true,
          date: true,
          notes: true,
          entityType: true,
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

    const expenseEntityIds = allRecentTransactions
      .filter((item) => item.entityType === "patient_case_expense" && item.entityId)
      .map((item) => item.entityId as number);
    const directDispenseIds = allRecentTransactions
      .filter((item) => item.entityType === "direct_pharmacy_dispense" && item.entityId)
      .map((item) => item.entityId as number);

    const [transactionExpenses, transactionDirectDispenses] = await Promise.all([
      expenseEntityIds.length === 0
        ? Promise.resolve([])
        : prisma.patientCaseExpense.findMany({
            where: { id: { in: expenseEntityIds } },
            select: {
              id: true,
              caseId: true,
              category: true,
              source: true,
              description: true,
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
          }),
      directDispenseIds.length === 0
        ? Promise.resolve([])
        : prisma.directPharmacyDispense.findMany({
            where: { id: { in: directDispenseIds } },
            select: {
              id: true,
              patientName: true,
              medicineName: true,
            },
          }),
    ]);

    const transactionExpenseMap = new Map(transactionExpenses.map((item) => [item.id, item]));
    const directDispenseMap = new Map(transactionDirectDispenses.map((item) => [item.id, item]));

    const patientAlerts = patientCases
      .map((item) => {
        const hasOpenApproval = item.approvals.some(
          (approval) => !approval.hasLimit || approval.type.includes("مفتوح"),
        );
        const alert = getPatientAlertStatus(item.approvedAmount, item.spentAmount, hasOpenApproval);
        if (!alert) return null;

        return {
          id: item.patientId,
          caseId: item.id,
          patientName: item.patient.fullName,
          caseLabel: item.caseType || `حالة #${item.id}`,
          type: alert.type,
          message: alert.message,
        };
      })
      .filter(Boolean)
      .slice(0, 8);

    const mappedTransactions = allRecentTransactions.map((transaction) => {
      const linkedExpense =
        transaction.entityType === "patient_case_expense" && transaction.entityId
          ? transactionExpenseMap.get(transaction.entityId)
          : null;
      const linkedDirectDispense =
        transaction.entityType === "direct_pharmacy_dispense" && transaction.entityId
          ? directDispenseMap.get(transaction.entityId)
          : null;

      const section = getTransactionSection(
        transaction.entityType,
        linkedExpense?.category,
        linkedExpense?.source,
      );

      return {
        ...transaction,
        section,
        caseId: linkedExpense?.caseId ?? null,
        patientId: linkedExpense?.patientCase.patientId ?? null,
        patientName:
          linkedExpense?.patientCase.patient.fullName ?? linkedDirectDispense?.patientName ?? null,
        label: linkedExpense?.description || linkedDirectDispense?.medicineName || transaction.notes,
      };
    });

    const filteredTransactions =
      transactionSection === "all"
        ? mappedTransactions
        : mappedTransactions.filter((item) => item.section === transactionSection);
    const transactionTotal = filteredTransactions.length;
    const pagedTransactions = filteredTransactions.slice(
      (transactionPage - 1) * transactionTake,
      (transactionPage - 1) * transactionTake + transactionTake,
    );

    return jsonUtf8({
      data: {
        patients: {
          approved: Number(patientAggregate._sum.approvedAmount || 0),
          spent: Number(patientAggregate._sum.spentAmount || 0),
          remaining: Number(patientAggregate._sum.remainingAmount || 0),
          casesOverLimit: patientAlerts.filter((item) => item?.type === "danger").length,
          casesNearLimit: patientAlerts.filter((item) => item?.type === "warning").length,
          approvalCount: patientApprovalsAggregate._count.id,
          recentCases: patientCases.slice(0, 8).map((item) => ({
            id: item.id,
            patientId: item.patientId,
            patientName: item.patient.fullName,
            caseType: item.caseType,
            approved: item.approvedAmount,
            spent: item.spentAmount,
            remaining: item.remainingAmount,
          })),
          recentExpenses: recentPatientExpenses.map((expense) => ({
            id: expense.id,
            caseId: expense.caseId,
            patientId: expense.patientCase.patientId,
            patientName: expense.patientCase.patient.fullName,
            category: expense.category,
            description: expense.description || expense.service?.name || "مصروف طبي",
            quantity: expense.quantity,
            total: expense.total,
            source: expense.source,
            createdAt: expense.createdAt,
          })),
          distribution: patientExpensesByCategory.map((row) => ({
            category: row.category,
            total: Number(row._sum.total || 0),
          })),
          alerts: patientAlerts,
        },
        prisoners: prisonerAggregate._count.id
          ? {
              approved: Number(prisonerAggregate._sum.approvedAmount || 0),
              spent: Number(prisonerAggregate._sum.usedAmount || 0),
              remaining: Math.max(
                Number(prisonerAggregate._sum.approvedAmount || 0) -
                  Number(prisonerAggregate._sum.usedAmount || 0),
                0,
              ),
              count: prisonerAggregate._count.id,
              recent: recentPrisoners.map((item) => ({
                id: item.id,
                name: item.name,
                approved: item.approvedAmount,
                spent: item.usedAmount,
                remaining: Math.max(item.approvedAmount - item.usedAmount, 0),
              })),
            }
          : null,
        general: {
          pharmacyDirectSpent: Number(directDispenseAggregate._sum.total || 0),
          pharmacyDirectCount: directDispenseAggregate._count.id,
          externalTreatmentSpent: Number(externalDispenseAggregate._sum.total || 0),
          externalTreatmentCount: externalDispenseAggregate._count.id,
          suppliesSpent: Number(suppliesAggregate._sum.price || 0),
          hasData:
            Number(directDispenseAggregate._sum.total || 0) > 0 ||
            Number(externalDispenseAggregate._sum.total || 0) > 0 ||
            Number(suppliesAggregate._sum.price || 0) > 0,
        },
        recentTransactions: pagedTransactions,
      },
      meta: {
        recentTransactions: {
          page: transactionPage,
          take: transactionTake,
          total: transactionTotal,
          totalPages: Math.max(1, Math.ceil(transactionTotal / transactionTake)),
          section: transactionSection,
        },
      },
    });
  } catch (error) {
    console.error("Finance summary error:", error);
    return jsonUtf8(
      { error: "تعذر تحميل لوحة المالية حاليًا. يرجى المحاولة بعد لحظات." },
      { status: 500 },
    );
  }
}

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
  try {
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
      patientSpentFT,
      suppliesSpentFT,
      pharmacyDirectSpentFT,
      prisonerSpentFT,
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
      prisma.financialTransaction.aggregate({
        where: {
          entityType: "patient_case_expense",
          transactionType: { in: ["expense", "debit"] },
        },
        _sum: { amount: true },
      }),
      prisma.financialTransaction.aggregate({
        where: {
          entityType: "supply",
          transactionType: { in: ["expense", "debit"] },
        },
        _sum: { amount: true },
      }),
      prisma.financialTransaction.aggregate({
        where: {
          entityType: "direct_pharmacy_dispense",
          transactionType: { in: ["expense", "debit"] },
        },
        _sum: { amount: true },
      }),
      prisma.financialTransaction.aggregate({
        where: {
          entityType: { in: ["Prisoner", "prisoner"] },
          transactionType: { in: ["expense", "debit"] },
        },
        _sum: { amount: true },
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

    // Calculate real-time aggregates
    const patientSpent = Number(patientSpentFT._sum.amount || patientAggregate._sum.spentAmount || 0);
    const patientApproved = Number(patientApprovalsAggregate._sum.amount || patientAggregate._sum.approvedAmount || 0);
    const patientRemaining = Math.max(patientApproved - patientSpent, 0);

    const suppliesSpent = Number(suppliesSpentFT._sum.amount || suppliesAggregate._sum.price || 0);
    const pharmacyDirectSpent = Number(pharmacyDirectSpentFT._sum.amount || directDispenseAggregate._sum.total || 0);

    let prisonerSpent = Number(prisonerSpentFT._sum.amount || 0);
    if (prisonerSpent === 0) {
      const prisonerTxAggregate = await prisma.prisonerTransaction.aggregate({
        where: { type: { in: ["EXPENSE", "expense"] } },
        _sum: { amount: true },
      });
      prisonerSpent = Number(prisonerTxAggregate._sum.amount || prisonerAggregate._sum.usedAmount || 0);
    }
    const prisonerApproved = Number(prisonerAggregate._sum.approvedAmount || 0);
    const prisonerRemaining = Math.max(prisonerApproved - prisonerSpent, 0);

    // Compute dynamic values for recent cases to ensure UI is synchronized
    const recentCaseIds = patientCases.map((c) => c.id);
    const [spentByCase, approvalsByCase] = await Promise.all([
      prisma.patientCaseExpense.groupBy({
        by: ["caseId"],
        where: { caseId: { in: recentCaseIds } },
        _sum: { total: true },
      }),
      prisma.patientCaseApproval.groupBy({
        by: ["caseId"],
        where: { caseId: { in: recentCaseIds }, status: { not: "ملغي" } },
        _sum: { amount: true },
      }),
    ]);

    const spentMap = new Map(spentByCase.map((s) => [s.caseId, Number(s._sum.total || 0)]));
    const approvedMap = new Map(approvalsByCase.map((a) => [a.caseId, Number(a._sum.amount || 0)]));

    const patientAlerts = patientCases
      .map((item) => {
        const hasOpenApproval = item.approvals.some(
          (approval) => !approval.hasLimit || approval.type.includes("مفتوح"),
        );
        const caseApproved = approvedMap.get(item.id) ?? item.approvedAmount;
        const caseSpent = spentMap.get(item.id) ?? item.spentAmount;
        const alert = getPatientAlertStatus(caseApproved, caseSpent, hasOpenApproval);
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
      .filter((item): item is NonNullable<typeof item> => item !== null)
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
          approved: patientApproved,
          spent: patientSpent,
          remaining: patientRemaining,
          casesOverLimit: patientAlerts.filter((item) => item?.type === "danger").length,
          casesNearLimit: patientAlerts.filter((item) => item?.type === "warning").length,
          approvalCount: patientApprovalsAggregate._count.id,
          recentCases: patientCases.slice(0, 8).map((item) => {
            const approved = approvedMap.get(item.id) ?? item.approvedAmount;
            const spent = spentMap.get(item.id) ?? item.spentAmount;
            const remaining = Math.max(approved - spent, 0);
            return {
              id: item.id,
              patientId: item.patientId,
              patientName: item.patient.fullName,
              caseType: item.caseType,
              approved,
              spent,
              remaining,
            };
          }),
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
              approved: prisonerApproved,
              spent: prisonerSpent,
              remaining: prisonerRemaining,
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
          pharmacyDirectSpent: pharmacyDirectSpent,
          pharmacyDirectCount: directDispenseAggregate._count.id,
          externalTreatmentSpent: Number(externalDispenseAggregate._sum.total || 0),
          externalTreatmentCount: externalDispenseAggregate._count.id,
          suppliesSpent: suppliesSpent,
          hasData:
            pharmacyDirectSpent > 0 ||
            Number(externalDispenseAggregate._sum.total || 0) > 0 ||
            suppliesSpent > 0,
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
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

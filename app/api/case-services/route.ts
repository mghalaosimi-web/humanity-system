import { NextRequest, NextResponse } from "next/server";
import {
  assertPatientCaseCanSpend,
  ensurePatientExpenseFinancialLink,
  syncPatientCaseFinancials,
} from "@/lib/patient-case-finance";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type RequestedService = {
  serviceId: number;
  quantity?: number;
  unitPrice?: number;
  discount?: number;
  customName?: string;
  source?: string;
  notes?: string;
};

async function requireCaseServiceCreate(request: NextRequest) {
  const casesActor = await requireApiAccess(request, "cases", "create").catch(() => null);
  if (!(casesActor instanceof NextResponse) && casesActor) return casesActor;

  const financeActor = await requireApiAccess(request, "finance", "create").catch(() => null);
  if (!(financeActor instanceof NextResponse) && financeActor) return financeActor;

  return requireApiAccess(request, "hospitalServices", "create");
}

function parseServiceDate(value: unknown) {
  if (!value) return new Date();
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function normalizeCategory(category: string) {
  const lower = category.toLowerCase();
  if (lower.includes("lab")) return "lab";
  if (lower.includes("radio")) return "radiology";
  if (lower.includes("medic")) return "medication";
  if (lower.includes("surg")) return "surgery";
  if (lower.includes("emer")) return "emergency";
  if (lower.includes("admin")) return "administrative";
  if (lower.includes("compan")) return "companion";
  if (lower.includes("finan")) return "financial";
  if (lower.includes("medical")) return "medical";
  return lower || "medical";
}

export async function POST(request: NextRequest) {
  try {
  const actor = await requireCaseServiceCreate(request);
  if (actor instanceof NextResponse) return actor;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const caseId = Number(body.caseId ?? 0);
    const serviceDate = parseServiceDate(body.serviceDate);
    const rawServices = Array.isArray(body.services)
      ? (body.services as RequestedService[])
      : body.serviceId
        ? [
            {
              serviceId: Number(body.serviceId),
              quantity: Number(body.quantity ?? 1),
              unitPrice: Number(body.unitPrice ?? 0),
              discount: Number(body.discount ?? 0),
              customName: String(body.customName ?? "").trim() || undefined,
              source: String(body.source ?? "internal").trim() || "internal",
            },
          ]
        : [];

    if (!caseId || rawServices.length === 0) {
      return NextResponse.json(
        { error: "Case ID and at least one service are required" },
        { status: 400 },
      );
    }

    const patientCase = await prisma.patientCase.findUnique({
      where: { id: caseId },
      include: { patient: { select: { fullName: true } } },
    });

    if (!patientCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const serviceIds = rawServices.map((item) => Number(item.serviceId)).filter(Boolean);
    const catalogServices = await prisma.service.findMany({
      where: { id: { in: serviceIds }, active: true },
    });
    const catalogMap = new Map(catalogServices.map((service) => [service.id, service]));

    const result = await prisma.$transaction(async (tx) => {
      const createdServices = [];
      const createdExpenses = [];

      for (const requested of rawServices) {
        const catalog = catalogMap.get(Number(requested.serviceId));
        if (!catalog) {
          throw new Error(`Service ${requested.serviceId} not found`);
        }

        const quantity = Number(requested.quantity ?? 1);
        const unitPrice = Number.isFinite(Number(requested.unitPrice))
          ? Number(requested.unitPrice)
          : catalog.defaultPrice;
        const discount = Number(requested.discount ?? 0);
        const total = quantity * unitPrice - discount;
        await assertPatientCaseCanSpend(tx, {
          caseId,
          additionalAmount: total,
        });

        const caseService = await tx.caseService.create({
          data: {
            caseId,
            serviceId: catalog.id,
            customName: requested.customName?.trim() || null,
            quantity,
            unitPrice,
            discount,
            total,
            source: requested.source?.trim() || "internal",
            status: "مكتمل",
            addedById: actor.id,
            date: serviceDate,
          },
          include: { service: true },
        });

        const expense = await tx.patientCaseExpense.create({
          data: {
            caseId,
            serviceId: catalog.id,
            category: normalizeCategory(catalog.category),
            description: requested.notes?.trim() || caseService.customName || catalog.name,
            amount: unitPrice,
            quantity,
            total,
            source: requested.source?.trim() || "internal",
            paidTo: patientCase.hospital || null,
            notes: requested.notes?.trim() || null,
            spentById: actor.id,
          },
        });

        await ensurePatientExpenseFinancialLink(tx, {
          caseId,
          expenseId: expense.id,
          category: normalizeCategory(catalog.category),
          amount: total,
          actorId: actor.id,
          notes: `خدمة ${catalog.name} للحالة ${caseId}`,
        });

        createdServices.push(caseService);
        createdExpenses.push(expense);
      }

      await tx.timeline.create({
        data: {
          caseId,
          action: "إضافة خدمات يومية",
          description: `تمت إضافة ${createdServices.length} خدمة جديدة للمريض ${patientCase.patient.fullName} بتاريخ ${serviceDate.toLocaleDateString("en-CA")}.`,
          createdById: actor.id,
        },
      });

      return { createdServices, createdExpenses };
    });

    await syncPatientCaseFinancials(prisma, caseId);

    return NextResponse.json(
      {
        data: result,
        message: "تمت إضافة الخدمات اليومية وربطها بالمصروفات بنجاح",
      },
      { status: 201 },
    );
  } catch (error: any) {
    console.error("Error adding case services:", error);
    return NextResponse.json(
      { error: error.message || "Failed to add case services" },
      { status: 500 },
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

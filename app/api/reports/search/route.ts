import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export const runtime = "nodejs";

function containsInsensitive(value: string) {
  return {
    contains: value,
    mode: "insensitive" as const,
  };
}

function buildDayStart(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  date.setHours(0, 0, 0, 0);
  return date;
}

function buildDayEnd(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  date.setHours(23, 59, 59, 999);
  return date;
}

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
  const { searchParams } = new URL(request.url);
  const q = String(searchParams.get("q") || "").trim();
  const type = String(searchParams.get("type") || "").trim();
  const section = String(searchParams.get("section") || "").trim();
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");
  const takeParam = Number.parseInt(searchParams.get("take") || "", 10);
  const take = Number.isFinite(takeParam) && takeParam > 0 ? Math.min(takeParam, 100) : 20;
  const pageParam = Number.parseInt(searchParams.get("page") || "", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const skip = (page - 1) * take;
  const where: Prisma.PatientCaseWhereInput = {};
  const andFilters: Prisma.PatientCaseWhereInput[] = [];
  const dateRange: Prisma.DateTimeFilter = {};
  const fromDate = dateFrom ? buildDayStart(dateFrom) : null;
  const toDate = dateTo ? buildDayEnd(dateTo) : null;
  if (fromDate) {
    dateRange.gte = fromDate;
  }
  if (toDate) {
    dateRange.lte = toDate;
  }
  if (q) {
    andFilters.push({
      OR: [
        { patient: { is: { fullName: containsInsensitive(q) } } },
        { patient: { is: { phone: containsInsensitive(q) } } },
        { hospital: containsInsensitive(q) },
        { doctor: containsInsensitive(q) },
        { caseType: containsInsensitive(q) },
        { disease: { is: { name: containsInsensitive(q) } } },
        { services: { some: { OR: [{ customName: containsInsensitive(q) }, { service: { is: { name: containsInsensitive(q) } } }] } } },
        { prescriptions: { some: { items: { some: { medicineName: containsInsensitive(q) } } } } },
      ],
    });
  }
  if (type) {
    andFilters.push({
      OR: [
        { caseType: containsInsensitive(type) },
        { disease: { is: { name: containsInsensitive(type) } } },
        { services: { some: { OR: [{ customName: containsInsensitive(type) }, { service: { is: { name: containsInsensitive(type) } } }] } } },
        { approvals: { some: { type: containsInsensitive(type) } } },
      ],
    });
  }
  if (section) {
    if (section === "pharmacy") {
      andFilters.push({
        OR: [
          {
            prescriptions: {
              some: Object.keys(dateRange).length ? { createdAt: dateRange } : {},
            },
          },
          {
            stockMovements: {
              some: Object.keys(dateRange).length ? { createdAt: dateRange } : {},
            },
          },
        ],
      });
    } else if (section === "finance") {
      andFilters.push({
        expenses: {
          some: Object.keys(dateRange).length ? { spentAt: dateRange } : {},
        },
      });
    } else if (section === "services") {
      andFilters.push({
        services: {
          some: Object.keys(dateRange).length ? { date: dateRange } : {},
        },
      });
    } else if (section === "patients" && Object.keys(dateRange).length) {
      andFilters.push({
        createdAt: dateRange,
      });
    }
  } else if (Object.keys(dateRange).length) {
    andFilters.push({
      OR: [
        { createdAt: dateRange },
        { services: { some: { date: dateRange } } },
        { expenses: { some: { spentAt: dateRange } } },
        { prescriptions: { some: { createdAt: dateRange } } },
        { stockMovements: { some: { createdAt: dateRange } } },
      ],
    });
  }
  if (andFilters.length) {
    where.AND = andFilters;
  }
  try {
    const [total, cases] = await Promise.all([
      prisma.patientCase.count({ where }),
      prisma.patientCase.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
        skip,
        take,
        select: {
          id: true,
          patientId: true,
          hospital: true,
          caseType: true,
          approvedAmount: true,
          spentAmount: true,
          remainingAmount: true,
          patient: {
            select: {
              fullName: true,
              phone: true,
            },
          },
          disease: {
            select: {
              name: true,
            },
          },
        },
      })
    ]);

    return jsonUtf8({
      data: cases.map((item) => ({
        caseId: item.id,
        patientId: item.patientId,
        patientName: item.patient.fullName,
        phone: item.patient.phone,
        hospital: item.hospital,
        diagnosis: item.disease?.name || item.caseType,
        totalApproved: item.approvedAmount,
        totalSpent: item.spentAmount,
        remaining: item.remainingAmount,
        patientUrl: `/patients/${item.patientId}`,
      })),
      meta: {
        total,
        page,
        take,
        totalPages: Math.max(1, Math.ceil(total / take)),
      }
    });
  } catch (error) {
    console.error("Report search failed:", error);
    return jsonUtf8(
      { error: "تعذر تنفيذ البحث في التقارير حاليًا. يرجى المحاولة بعد لحظات." },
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

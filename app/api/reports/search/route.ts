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

export async function GET(request: NextRequest) {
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

  if (q) {
    where.OR = [
      { patient: { fullName: containsInsensitive(q) } },
      { patient: { phone: containsInsensitive(q) } },
      { hospital: containsInsensitive(q) },
      { doctor: containsInsensitive(q) },
      { caseType: containsInsensitive(q) },
      { disease: { name: containsInsensitive(q) } },
      { services: { some: { service: { name: containsInsensitive(q) } } } },
      { prescriptions: { some: { items: { some: { medicineName: containsInsensitive(q) } } } } },
    ];
  }

  if (type) {
    where.caseType = type;
  }

  if (dateFrom || dateTo) {
    where.createdAt = {};
    if (dateFrom) {
      const fromDate = new Date(dateFrom);
      if (!Number.isNaN(fromDate.getTime())) {
        fromDate.setHours(0, 0, 0, 0);
        where.createdAt.gte = fromDate;
      }
    }
    if (dateTo) {
      const toDate = new Date(dateTo);
      if (!Number.isNaN(toDate.getTime())) {
        toDate.setHours(23, 59, 59, 999);
        where.createdAt.lte = toDate;
      }
    }
  }

  if (section) {
    if (section === "pharmacy") {
      where.prescriptions = { some: {} };
    } else if (section === "finance") {
      where.expenses = { some: {} };
    } else if (section === "services") {
      where.services = { some: {} };
    }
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
        totalPages: Math.ceil(total / take),
      }
    });
  } catch (error) {
    console.error("Report search failed:", error);
    return jsonUtf8(
      { error: "تعذر تنفيذ البحث في التقارير حاليًا. يرجى المحاولة بعد لحظات." },
      { status: 500 },
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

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
  const takeParam = Number.parseInt(searchParams.get("take") || "", 10);
  const take = Number.isFinite(takeParam) && takeParam > 0 ? Math.min(takeParam, 50) : 20;

  if (!q) {
    return jsonUtf8({ data: [] });
  }

  try {
    const cases = await prisma.patientCase.findMany({
      where: {
        OR: [
          { patient: { fullName: containsInsensitive(q) } },
          { patient: { phone: containsInsensitive(q) } },
          { hospital: containsInsensitive(q) },
          { doctor: containsInsensitive(q) },
          { caseType: containsInsensitive(q) },
          { disease: { name: containsInsensitive(q) } },
          { services: { some: { service: { name: containsInsensitive(q) } } } },
          { prescriptions: { some: { items: { some: { medicineName: containsInsensitive(q) } } } } },
        ],
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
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
    });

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
    });
  } catch (error) {
    console.error("Report search failed:", error);
    return jsonUtf8(
      { error: "تعذر تنفيذ البحث في التقارير حاليًا. يرجى المحاولة بعد لحظات." },
      { status: 500 },
    );
  }
}

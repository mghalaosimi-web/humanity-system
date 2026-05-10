import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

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

  if (!q) {
    return jsonUtf8({ data: [] });
  }

  try {
    const cases = await prisma.patientCase.findMany({
      where: {
        OR: [
          { patient: { fullName: { contains: q } } },
          { patient: { phone: { contains: q } } },
          { hospital: { contains: q } },
          { disease: { name: { contains: q } } },
          { services: { some: { service: { name: { contains: q } } } } },
          { prescriptions: { some: { items: { some: { medicineName: { contains: q } } } } } },
        ],
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      take: 20,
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
      { error: error instanceof Error ? error.message : "Search failed" },
      { status: 500 },
    );
  }
}

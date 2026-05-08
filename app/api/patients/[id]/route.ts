import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const actor = await requireApiAccess(request, "patients", "read").catch(() => null);
  if (actor instanceof NextResponse) {
    const fallback = await requireApiAccess(request, "cases", "read");
    if (fallback instanceof NextResponse) return fallback;
  }

  try {
    const patientId = parseInt(resolvedParams.id);
    const patient = await prisma.patient.findUnique({
      where: { id: patientId },
      include: {
        cases: {
          include: {
            disease: true,
            timelines: {
              include: { createdBy: { select: { id: true, name: true } } },
              orderBy: { createdAt: 'desc' },
            },
            services: { include: { service: true, addedBy: { select: { id: true, name: true } } }, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] },
            approvals: { include: { approvedBy: { select: { id: true, name: true } } }, orderBy: { createdAt: 'desc' } },
            expenses: { include: { spentBy: { select: { id: true, name: true } }, approval: true, service: true }, orderBy: { createdAt: 'desc' } },
            prescriptions: { include: { items: true, createdBy: { select: { name: true } } }, orderBy: { createdAt: 'desc' } }
          },
          orderBy: { createdAt: 'desc' }
        },
      }
    });

    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    const patientPhoto = await prisma.attachment.findFirst({
      where: {
        entityType: "patient",
        entityId: patientId,
        category: "patient_photo",
        isDeleted: false,
      },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        content: true,
        isPrimary: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      data: {
        ...patient,
        photoUrl: patientPhoto?.content ?? null,
        patientPhotoId: patientPhoto?.id ?? null,
      },
    });
  } catch (error: any) {
    console.error("Error fetching patient:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch patient" }, { status: 500 });
  }
}

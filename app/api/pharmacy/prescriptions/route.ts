import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { createPrescriptionWorkflow, pharmacyError } from "@/lib/pharmacy-server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  try {
    const prescriptions = await prisma.prescription.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        patientCase: {
          select: {
            id: true,
            caseType: true,
            status: true,
          },
        },
        patient: {
          select: {
            id: true,
            fullName: true,
          },
        },
        items: true,
        createdBy: {
          select: {
            name: true,
          },
        },
      },
    });

    return jsonUtf8({ data: prescriptions });
  } catch (error) {
    console.error("Failed to fetch prescriptions:", error);
    return pharmacyError("تعذر جلب وصفات الصيدلية.", 500);
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const result = await createPrescriptionWorkflow({
      actor: {
        id: actor.id,
        name: actor.name,
        role: actor.role,
      },
      caseId: Number(body.caseId ?? 0),
      patientId: Number(body.patientId ?? 0),
      doctorName: String(body.doctorName ?? "").trim() || null,
      diagnosis: String(body.diagnosis ?? "").trim() || null,
      notes: String(body.notes ?? "").trim() || null,
      items: Array.isArray(body.items)
        ? body.items.map((item) => ({
            medicineId: Number((item as Record<string, unknown>).medicineId ?? 0),
            medicineName: String((item as Record<string, unknown>).medicineName ?? "").trim(),
            quantity: Number((item as Record<string, unknown>).quantity ?? 0),
            unitPrice: Number((item as Record<string, unknown>).unitPrice ?? 0),
            total: Number((item as Record<string, unknown>).total ?? 0),
            dosage: String((item as Record<string, unknown>).dosage ?? "").trim() || null,
            duration: String((item as Record<string, unknown>).duration ?? "").trim() || null,
            instructions:
              String((item as Record<string, unknown>).instructions ?? "").trim() || null,
          }))
        : [],
    });

    return jsonUtf8(
      {
        data: result.prescription,
        message: "تم صرف الوصفة العلاجية بنجاح.",
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to create prescription:", error);
    return pharmacyError(
      error instanceof Error ? error.message : "تعذر صرف العلاج للمريض.",
      400,
    );
  }
}

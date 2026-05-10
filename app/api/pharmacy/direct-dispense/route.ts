import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { createDirectDispenseWorkflow, pharmacyError } from "@/lib/pharmacy-server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  try {
    const directDispenses = await prisma.directPharmacyDispense.findMany({
      orderBy: [{ dispensedAt: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        dispensedBy: { select: { name: true } },
        medicine: { select: { id: true, name: true, unit: true } },
      },
    });

    return jsonUtf8({ data: directDispenses });
  } catch (error) {
    console.error("Failed to fetch direct dispenses:", error);
    return pharmacyError("تعذر جلب سجل الصرف المباشر.", 500);
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;

    const result = await createDirectDispenseWorkflow({
      actor: {
        id: actor.id,
        name: actor.name,
        role: actor.role,
      },
      patientName: String(body.patientName ?? "").trim(),
      patientPhone: String(body.patientPhone ?? "").trim() || null,
      age: String(body.age ?? "").trim() || null,
      diagnosis: String(body.diagnosis ?? "").trim() || null,
      notes: String(body.notes ?? "").trim() || null,
      items: Array.isArray(body.items)
        ? body.items.map((item) => ({
            medicineId: Number((item as Record<string, unknown>).medicineId ?? 0),
            medicineName: String((item as Record<string, unknown>).medicineName ?? "").trim(),
            quantity: Number((item as Record<string, unknown>).quantity ?? 0),
            unitPrice: Number((item as Record<string, unknown>).unitPrice ?? 0),
            total: Number((item as Record<string, unknown>).total ?? 0),
          }))
        : [],
    });

    return jsonUtf8(
      {
        data: result.createdRecords,
        message: "تم الصرف المباشر بنجاح.",
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to create direct dispense:", error);
    return pharmacyError(
      error instanceof Error ? error.message : "تعذر تسجيل الصرف المباشر.",
      400,
    );
  }
}

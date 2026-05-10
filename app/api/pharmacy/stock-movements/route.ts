import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { adjustMedicineStock, pharmacyError } from "@/lib/pharmacy-server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  try {
    const movements = await prisma.pharmacyStockMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        medicine: true,
        createdBy: { select: { name: true } },
        patientCase: {
          select: {
            id: true,
            patient: { select: { id: true, fullName: true } },
          },
        },
      },
    });

    return jsonUtf8({ data: movements });
  } catch (error) {
    console.error("Failed to fetch stock movements:", error);
    return pharmacyError("تعذر جلب حركات المخزون.", 500);
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "update");
  if (actor instanceof NextResponse) {
    return actor;
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const result = await adjustMedicineStock({
      actor: { id: actor.id, name: actor.name, role: actor.role },
      medicineId: Number(body.medicineId ?? 0),
      type: String(body.type ?? "IN") as "IN" | "OUT" | "ADJUSTMENT",
      quantity: Number(body.quantity ?? 0),
      reason: String(body.reason ?? "").trim() || null,
    });

    return jsonUtf8(
      {
        data: result.movement,
        message: "تم تحديث المخزون بنجاح.",
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to update stock:", error);
    return pharmacyError(
      error instanceof Error ? error.message : "تعذر تحديث المخزون.",
      400,
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit-server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function toNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toText(value: unknown) {
  const text = String(value ?? "").trim();
  return text || null;
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
  const { id } = await params;
  const actor = await requireApiAccess(request, "pharmacy", "update");
  if (actor instanceof NextResponse) {
    return actor;
  }
  try {
    const medicineId = Number(id);
    if (!medicineId) {
      return jsonUtf8({ error: "معرف الدواء غير صالح." }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const current = await prisma.medicine.findUnique({ where: { id: medicineId } });
    if (!current) {
      return jsonUtf8({ error: "الدواء غير موجود." }, { status: 404 });
    }

    const updated = await prisma.medicine.update({
      where: { id: medicineId },
      data: {
        name: String(body.name ?? current.name).trim() || current.name,
        category: body.category !== undefined ? toText(body.category) : current.category,
        unit: body.unit !== undefined ? toText(body.unit) : current.unit,
        defaultPrice:
          body.defaultPrice !== undefined ? (toNumber(body.defaultPrice) ?? current.defaultPrice) : current.defaultPrice,
        minStockAlert:
          body.minStockAlert !== undefined ? (toNumber(body.minStockAlert) ?? current.minStockAlert) : current.minStockAlert,
        expiryDate:
          body.expiryDate !== undefined
            ? toText(body.expiryDate)
              ? new Date(String(body.expiryDate))
              : null
            : current.expiryDate,
        supplier: body.supplier !== undefined ? toText(body.supplier) : current.supplier,
        notes: body.notes !== undefined ? toText(body.notes) : current.notes,
        active:
          typeof body.active === "boolean"
            ? body.active
            : current.active,
      },
    });

    await createAuditLog({
      action: "UPDATE",
      module: "pharmacy",
      entityType: "medicine",
      entityId: updated.id,
      entityName: updated.name,
      actor,
      details: `تم تحديث بيانات الدواء ${updated.name}.`,
      oldValues: current,
      newValues: updated,
    }).catch(() => null);

    return jsonUtf8({
      data: updated,
      message: "تم تحديث بيانات الدواء بنجاح.",
    });
  } catch (error) {
    console.error("Failed to update medicine:", error);
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "تعذر تحديث بيانات الدواء." },
      { status: 400 },
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in PUT:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

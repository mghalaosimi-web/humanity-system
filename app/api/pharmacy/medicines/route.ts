import { NextRequest, NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit-server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function toNumber(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toText(value: unknown) {
  const text = String(value ?? "").trim();
  return text || null;
}

export async function GET(request: NextRequest) {
  let actor = await requireApiAccess(request, "pharmacy", "read").catch(() => null);
  if (actor instanceof NextResponse) {
    actor = await requireApiAccess(request, "cases", "read").catch(() => null);
    if (actor instanceof NextResponse) {
      actor = await requireApiAccess(request, "hospitalServices", "read");
      if (actor instanceof NextResponse) {
        return actor;
      }
    }
  }

  try {
    const medicines = await prisma.medicine.findMany({
      orderBy: [{ active: "desc" }, { name: "asc" }],
    });

    return jsonUtf8({ data: medicines });
  } catch (error) {
    console.error("Failed to fetch medicines:", error);
    return jsonUtf8({ error: "تعذر جلب قائمة الأدوية." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = String(body.name ?? "").trim();
    if (!name) {
      return jsonUtf8({ error: "اسم الدواء مطلوب." }, { status: 400 });
    }

    const stockQuantity = toNumber(body.stockQuantity, 0);
    const medicine = await prisma.medicine.create({
      data: {
        name,
        category: toText(body.category),
        unit: toText(body.unit),
        defaultPrice: toNumber(body.defaultPrice, 0),
        stockQuantity,
        minStockAlert: toNumber(body.minStockAlert, 10),
        expiryDate: toText(body.expiryDate) ? new Date(String(body.expiryDate)) : null,
        supplier: toText(body.supplier),
        notes: toText(body.notes),
        active: true,
      },
    });

    if (stockQuantity > 0) {
      await prisma.pharmacyStockMovement.create({
        data: {
          medicineId: medicine.id,
          type: "IN",
          quantity: stockQuantity,
          reason: "رصيد افتتاحي",
          createdById: actor.id,
        },
      });
    }

    await createAuditLog({
      action: "CREATE",
      module: "pharmacy",
      entityType: "medicine",
      entityId: medicine.id,
      entityName: medicine.name,
      actor,
      details: `تمت إضافة دواء جديد: ${medicine.name}.`,
    }).catch(() => null);

    return jsonUtf8(
      {
        data: medicine,
        message: "تمت إضافة الدواء بنجاح.",
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to create medicine:", error);
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "تعذر إضافة الدواء." },
      { status: 400 },
    );
  }
}

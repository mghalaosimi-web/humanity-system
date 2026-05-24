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

function toPositiveInt(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export async function GET(request: NextRequest) {
  try {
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
    const { searchParams } = new URL(request.url);
    const page = toPositiveInt(searchParams.get("page"), 1);
    const take = Math.min(toPositiveInt(searchParams.get("take"), 12), 100);
    const q = String(searchParams.get("q") ?? "").trim();
    const category = String(searchParams.get("category") ?? "").trim();
    const lowStockOnly = searchParams.get("lowStock") === "1";
    const expiringOnly = searchParams.get("expiring") === "1";
    const activeOnly = searchParams.get("activeOnly") === "1";
    const forOptions = searchParams.get("forOptions") === "1";
    const now = new Date();
    const nearExpiryDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const where = {
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { category: { contains: q, mode: "insensitive" as const } },
              { supplier: { contains: q, mode: "insensitive" as const } },
              { notes: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
      ...(category && category !== "all" ? { category } : {}),
      ...(activeOnly ? { active: true } : {}),
      ...(expiringOnly
        ? {
            expiryDate: {
              gte: now,
              lte: nearExpiryDate,
            },
          }
        : {}),
    };

    const [categoriesSource, pagedMedicines, matchingMedicines] = await Promise.all([
      prisma.medicine.findMany({
        where: activeOnly ? { active: true } : undefined,
        select: { category: true },
      }),
      lowStockOnly || forOptions
        ? Promise.resolve([])
        : prisma.medicine.findMany({
            where,
            orderBy: [{ active: "desc" }, { name: "asc" }],
            skip: (page - 1) * take,
            take,
            select: {
              id: true,
              name: true,
              category: true,
              unit: true,
              defaultPrice: true,
              stockQuantity: true,
              minStockAlert: true,
              expiryDate: true,
              supplier: true,
              notes: true,
              active: true,
            },
          }),
      lowStockOnly || forOptions
        ? prisma.medicine.findMany({
            where,
            orderBy: [{ active: "desc" }, { name: "asc" }],
            select: {
              id: true,
              name: true,
              category: true,
              unit: true,
              defaultPrice: true,
              stockQuantity: true,
              minStockAlert: true,
              expiryDate: true,
              supplier: true,
              notes: true,
              active: true,
            },
          })
        : Promise.resolve([]),
    ]);

    const baseMedicines = lowStockOnly || forOptions ? matchingMedicines : pagedMedicines;
    const lowStockFiltered = lowStockOnly
      ? baseMedicines.filter((item) => item.stockQuantity <= item.minStockAlert)
      : baseMedicines;
    const filteredMedicines =
      lowStockOnly && !forOptions
        ? lowStockFiltered.slice((page - 1) * take, (page - 1) * take + take)
        : lowStockFiltered;
    const total = lowStockOnly ? lowStockFiltered.length : forOptions ? filteredMedicines.length : await prisma.medicine.count({ where });

    const categories = Array.from(
      new Set(
        categoriesSource
          .map((item) => String(item.category ?? "").trim())
          .filter(Boolean),
      ),
    ).sort((a, b) => a.localeCompare(b, "ar"));

    return jsonUtf8({
      data: filteredMedicines,
      meta: {
        page,
        take: forOptions ? filteredMedicines.length : take,
        total,
        totalPages: forOptions ? 1 : Math.max(1, Math.ceil(total / take)),
        categories,
      },
    });
  } catch (error) {
    console.error("Failed to fetch medicines:", error);
    return jsonUtf8({ error: "تعذر جلب قائمة الأدوية." }, { status: 500 });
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

export async function POST(request: NextRequest) {
  try {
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
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

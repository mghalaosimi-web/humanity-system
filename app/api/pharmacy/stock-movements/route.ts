import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { adjustMedicineStock, pharmacyError } from "@/lib/pharmacy-server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function toPositiveInt(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "pharmacy", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }
  try {
    const { searchParams } = new URL(request.url);
    const page = toPositiveInt(searchParams.get("page"), 1);
    const take = Math.min(toPositiveInt(searchParams.get("take"), 12), 100);
    const q = String(searchParams.get("q") ?? "").trim();
    const type = String(searchParams.get("type") ?? "").trim();

    const where = {
      ...(type && type !== "all" ? { type } : {}),
      ...(q
        ? {
            OR: [
              { reason: { contains: q, mode: "insensitive" as const } },
              { medicine: { name: { contains: q, mode: "insensitive" as const } } },
              { patientCase: { patient: { fullName: { contains: q, mode: "insensitive" as const } } } },
            ],
          }
        : {}),
    };

    const [total, movements] = await Promise.all([
      prisma.pharmacyStockMovement.count({ where }),
      prisma.pharmacyStockMovement.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * take,
        take,
        select: {
          id: true,
          medicineId: true,
          type: true,
          quantity: true,
          reason: true,
          createdAt: true,
          medicine: {
            select: {
              id: true,
              name: true,
            },
          },
          createdBy: { select: { name: true } },
          patientCase: {
            select: {
              id: true,
              patient: { select: { id: true, fullName: true } },
            },
          },
        },
      }),
    ]);

    return jsonUtf8({
      data: movements,
      meta: {
        page,
        take,
        total,
        totalPages: Math.max(1, Math.ceil(total / take)),
      },
    });
  } catch (error) {
    console.error("Failed to fetch stock movements:", error);
    return pharmacyError("تعذر جلب حركات المخزون.", 500);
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
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

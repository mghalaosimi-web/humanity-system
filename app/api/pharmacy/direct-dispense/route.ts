import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { createDirectDispenseWorkflow, pharmacyError } from "@/lib/pharmacy-server";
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
    const where = q
      ? {
          OR: [
            { patientName: { contains: q, mode: "insensitive" as const } },
            { patientPhone: { contains: q, mode: "insensitive" as const } },
            { diagnosis: { contains: q, mode: "insensitive" as const } },
            { medicineName: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : undefined;

    const [total, directDispenses] = await Promise.all([
      prisma.directPharmacyDispense.count({ where }),
      prisma.directPharmacyDispense.findMany({
        where,
        orderBy: [{ dispensedAt: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * take,
        take,
        select: {
          id: true,
          patientName: true,
          patientPhone: true,
          age: true,
          diagnosis: true,
          medicineId: true,
          medicineName: true,
          quantity: true,
          unitPrice: true,
          total: true,
          notes: true,
          dispensedAt: true,
          dispensedBy: { select: { name: true } },
        },
      }),
    ]);

    return jsonUtf8({
      data: directDispenses,
      meta: {
        page,
        take,
        total,
        totalPages: Math.max(1, Math.ceil(total / take)),
      },
    });
  } catch (error) {
    console.error("Failed to fetch direct dispenses:", error);
    return pharmacyError("تعذر جلب سجل الصرف المباشر.", 500);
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
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

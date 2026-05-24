import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { createPrescriptionWorkflow, pharmacyError } from "@/lib/pharmacy-server";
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
            { doctorName: { contains: q, mode: "insensitive" as const } },
            { diagnosis: { contains: q, mode: "insensitive" as const } },
            { notes: { contains: q, mode: "insensitive" as const } },
            { patient: { fullName: { contains: q, mode: "insensitive" as const } } },
            { items: { some: { medicineName: { contains: q, mode: "insensitive" as const } } } },
          ],
        }
      : undefined;

    const [total, prescriptions] = await Promise.all([
      prisma.prescription.count({ where }),
      prisma.prescription.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * take,
        take,
        select: {
          id: true,
          caseId: true,
          patientId: true,
          doctorName: true,
          diagnosis: true,
          notes: true,
          createdAt: true,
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
          items: {
            select: {
              id: true,
              medicineId: true,
              medicineName: true,
              quantity: true,
              unitPrice: true,
              total: true,
              dosage: true,
              duration: true,
              instructions: true,
            },
          },
          createdBy: {
            select: {
              name: true,
            },
          },
        },
      }),
    ]);

    return jsonUtf8({
      data: prescriptions,
      meta: {
        page,
        take,
        total,
        totalPages: Math.max(1, Math.ceil(total / take)),
      },
    });
  } catch (error) {
    console.error("Failed to fetch prescriptions:", error);
    return pharmacyError("تعذر جلب وصفات الصيدلية.", 500);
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
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

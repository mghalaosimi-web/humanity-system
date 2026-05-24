import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function toPositiveInt(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
  const { id } = await params;
  let actor = await requireApiAccess(request, "cases", "read").catch(() => null);
  if (actor instanceof NextResponse) {
    actor = await requireApiAccess(request, "pharmacy", "read").catch(() => null);
    if (actor instanceof NextResponse) {
      return actor;
    }
  }
  try {
    const caseId = Number(id);
    if (!caseId) {
      return jsonUtf8({ error: "معرف الحالة غير صالح." }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const page = toPositiveInt(searchParams.get("page"), 1);
    const take = Math.min(toPositiveInt(searchParams.get("take"), 12), 100);

    const [total, prescriptions] = await Promise.all([
      prisma.prescription.count({ where: { caseId } }),
      prisma.prescription.findMany({
        where: { caseId },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * take,
        take,
        include: {
          items: {
            include: {
              medicine: {
                select: {
                  id: true,
                  name: true,
                  unit: true,
                },
              },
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
      data: prescriptions.map((prescription) => ({
        ...prescription,
        items: prescription.items.map((item) => ({
          ...item,
          medicine: item.medicine?.name ?? null,
          medicineUnit: item.medicine?.unit ?? null,
        })),
      })),
      meta: {
        page,
        take,
        total,
        totalPages: Math.max(1, Math.ceil(total / take)),
      },
    });
  } catch (error) {
    console.error("Failed to fetch treatments:", error);
    return jsonUtf8({ error: "تعذر جلب علاجات الحالة." }, { status: 500 });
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

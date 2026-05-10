import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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

    const prescriptions = await prisma.prescription.findMany({
      where: { caseId },
      orderBy: { createdAt: "desc" },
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
    });

    return jsonUtf8({
      data: prescriptions.map((prescription) => ({
        ...prescription,
        items: prescription.items.map((item) => ({
          ...item,
          medicine: item.medicine?.name ?? null,
          medicineUnit: item.medicine?.unit ?? null,
        })),
      })),
    });
  } catch (error) {
    console.error("Failed to fetch treatments:", error);
    return jsonUtf8({ error: "تعذر جلب علاجات الحالة." }, { status: 500 });
  }
}

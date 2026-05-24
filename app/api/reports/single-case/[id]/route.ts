import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
  const resolvedParams = await params;
  const actor = await requireApiAccess(request, "reports", "read").catch(() => null);
  if (actor instanceof NextResponse) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const id = parseInt(resolvedParams.id);
    const patientCase = await prisma.patientCase.findUnique({
      where: { id },
      include: {
        patient: true,
        approvals: true,
        expenses: { orderBy: { createdAt: 'desc' } },
        services: { include: { service: true } },
        prescriptions: { include: { items: true } },
        timelines: { orderBy: { createdAt: 'desc' }, include: { createdBy: { select: { name: true } } } },
        createdBy: { select: { name: true } },
      }
    });

    if (!patientCase) return NextResponse.json({ error: "Case not found" }, { status: 404 });

    return NextResponse.json({ data: patientCase });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch single case report" }, { status: 500 });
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

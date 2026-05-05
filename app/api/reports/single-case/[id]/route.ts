import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
}

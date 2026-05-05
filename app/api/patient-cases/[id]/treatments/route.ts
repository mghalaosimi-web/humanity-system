import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  let actor = await requireApiAccess(request, "cases", "read").catch(() => null);
  if (actor instanceof NextResponse) {
     actor = await requireApiAccess(request, "pharmacy", "read").catch(() => null);
     if (actor instanceof NextResponse) return actor;
  }

  try {
    const caseId = parseInt(resolvedParams.id);
    const prescriptions = await prisma.prescription.findMany({
      where: { caseId },
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        createdBy: { select: { name: true } }
      }
    });

    return NextResponse.json({ data: prescriptions });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch treatments" }, { status: 500 });
  }
}

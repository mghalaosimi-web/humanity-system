import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "reports", "read").catch(() => null);
  if (actor instanceof NextResponse) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") || "";

  try {
    const orConditions: any[] = [
      { patient: { fullName: { contains: q } } },
      { hospital: { contains: q } },
      { disease: { name: { contains: q } } }
    ];

    if (q) {
      orConditions.push({ patient: { phone: { contains: q } } });
    }

    const qId = parseInt(q);
    if (!isNaN(qId)) {
      orConditions.push({ id: qId });
    }

    const cases = await prisma.patientCase.findMany({
      where: {
        OR: orConditions
      },
      include: {
        patient: true,
        expenses: true,
        timelines: { orderBy: { createdAt: 'desc' }, take: 5 }
      },
      take: 20
    });

    return NextResponse.json({ data: cases });
  } catch (error: any) {
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}

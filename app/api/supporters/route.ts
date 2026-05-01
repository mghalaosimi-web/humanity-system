import { NextRequest, NextResponse } from "next/server";
import { mapDbSupporter, mapSupporterPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "prisoners", "read");
  if (actor instanceof NextResponse) return actor;

  const supporters = await prisma.supporter.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(supporters.map(mapDbSupporter));
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "prisoners", "create");
  if (actor instanceof NextResponse) return actor;

  const body = await request.json();

  try {
    const created = await prisma.supporter.create({
      data: mapSupporterPayload(body),
    });
    return NextResponse.json(mapDbSupporter(created), { status: 201 });
  } catch (error) {
    console.error("Error creating supporter:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء إضافة الداعم." }, { status: 500 });
  }
}

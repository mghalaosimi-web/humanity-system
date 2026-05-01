import { NextRequest, NextResponse } from "next/server";
import { mapDbPrisonerLog, mapPrisonerLogPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "prisoners", "read");
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;
  const prisonerId = Number(id);

  const logs = await prisma.prisonerLog.findMany({
    where: { prisonerId },
    orderBy: { date: "desc" },
  });

  return NextResponse.json(logs.map(mapDbPrisonerLog));
}

export async function POST(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "prisoners", "create");
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;
  const prisonerId = Number(id);
  const body = await request.json();

  try {
    const created = await prisma.prisonerLog.create({
      data: mapPrisonerLogPayload(body, prisonerId),
    });
    return NextResponse.json(mapDbPrisonerLog(created), { status: 201 });
  } catch (error) {
    console.error("Error creating prisoner log:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء إضافة سجل الحدث." }, { status: 500 });
  }
}

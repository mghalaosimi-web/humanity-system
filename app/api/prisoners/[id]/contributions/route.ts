import { NextRequest, NextResponse } from "next/server";
import { mapDbSupporterContribution, mapSupporterContributionPayload } from "@/lib/db-mappers";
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

  const contributions = await prisma.supporterContribution.findMany({
    where: { prisonerId },
    orderBy: { createdAt: "desc" },
    include: { supporter: true },
  });

  return NextResponse.json(contributions.map(mapDbSupporterContribution));
}

export async function POST(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "prisoners", "create");
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;
  const prisonerId = Number(id);
  const body = await request.json();

  try {
    const created = await prisma.supporterContribution.create({
      data: mapSupporterContributionPayload(body, prisonerId),
      include: { supporter: true },
    });
    return NextResponse.json(mapDbSupporterContribution(created), { status: 201 });
  } catch (error) {
    console.error("Error creating supporter contribution:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء إضافة مساهمة الداعم." }, { status: 500 });
  }
}

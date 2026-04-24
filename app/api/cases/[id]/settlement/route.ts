import { NextRequest, NextResponse } from "next/server";
import { mapCaseDeathSettlementPayload, mapDbCaseDeathSettlement } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "cases", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const caseId = Number(id);
  if (!Number.isFinite(caseId)) {
    return NextResponse.json({ message: "معرف الحالة غير صحيح." }, { status: 400 });
  }

  const settlement = await prisma.caseDeathSettlement.findFirst({
    where: { caseId },
    include: {
      createdBy: {
        select: { name: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(settlement ? mapDbCaseDeathSettlement(settlement) : null);
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "cases", "update");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const caseId = Number(id);
  const body = await request.json();

  if (!Number.isFinite(caseId)) {
    return NextResponse.json({ message: "معرف الحالة غير صحيح." }, { status: 400 });
  }

  const existing = await prisma.caseDeathSettlement.findFirst({
    where: { caseId },
  });

  const payload = mapCaseDeathSettlementPayload(
    {
      ...body,
      createdById: actor.id,
    },
    caseId,
  );

  const settlement = existing
    ? await prisma.caseDeathSettlement.update({
        where: { id: existing.id },
        data: payload,
        include: {
          createdBy: {
            select: { name: true },
          },
        },
      })
    : await prisma.caseDeathSettlement.create({
        data: payload,
        include: {
          createdBy: {
            select: { name: true },
          },
        },
      });

  return NextResponse.json(mapDbCaseDeathSettlement(settlement));
}

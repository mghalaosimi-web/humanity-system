import { NextRequest, NextResponse } from "next/server";
import { mapDbEmployeeAllowance, mapEmployeeAllowancePayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "finance", "update");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const numericId = Number(id);
  const body = await request.json();

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف الاعتماد غير صحيح." }, { status: 400 });
  }

  const allowance = await prisma.employeeAllowance.update({
    where: { id: numericId },
    data: mapEmployeeAllowancePayload({
      ...body,
      approvedById: actor.id,
    }),
    include: {
      employee: {
        select: { name: true },
      },
      approvedBy: {
        select: { name: true },
      },
    },
  });

  return NextResponse.json(mapDbEmployeeAllowance(allowance));
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "finance", "delete");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const numericId = Number(id);

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف الاعتماد غير صحيح." }, { status: 400 });
  }

  await prisma.employeeAllowance.delete({
    where: { id: numericId },
  });

  return NextResponse.json({ ok: true });
}

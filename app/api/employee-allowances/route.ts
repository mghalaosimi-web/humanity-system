import { NextRequest, NextResponse } from "next/server";
import { mapDbEmployeeAllowance, mapEmployeeAllowancePayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "finance", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const allowances = await prisma.employeeAllowance.findMany({
    include: {
      employee: {
        select: { name: true },
      },
      approvedBy: {
        select: { name: true },
      },
    },
    orderBy: { allowanceDate: "desc" },
  });

  return NextResponse.json(allowances.map(mapDbEmployeeAllowance));
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "finance", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const body = await request.json();
  const allowance = await prisma.employeeAllowance.create({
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

  return NextResponse.json(mapDbEmployeeAllowance(allowance), { status: 201 });
}

import { NextRequest, NextResponse } from "next/server";
import { mapDbPrisonerTransaction, mapPrisonerTransactionPayload } from "@/lib/db-mappers";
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

  const transactions = await prisma.prisonerTransaction.findMany({
    where: { prisonerId },
    orderBy: { date: "desc" },
    include: {
      account: true,
      costCenter: true,
    },
  });

  return NextResponse.json(transactions.map(mapDbPrisonerTransaction));
}

export async function POST(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "prisoners", "create");
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;
  const prisonerId = Number(id);
  const body = await request.json();

  try {
    const created = await prisma.prisonerTransaction.create({
      data: mapPrisonerTransactionPayload(body, prisonerId),
      include: {
        account: true,
        costCenter: true,
      },
    });
    return NextResponse.json(mapDbPrisonerTransaction(created), { status: 201 });
  } catch (error) {
    console.error("Error creating prisoner transaction:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء إضافة العملية المالية." }, { status: 500 });
  }
}

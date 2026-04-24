import { NextRequest, NextResponse } from "next/server";
import { mapDbSupply, mapSupplyPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "supplies", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const supplies = await prisma.supply.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(supplies.map(mapDbSupply));
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "supplies", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const body = await request.json();
  const createdSupply = await prisma.supply.create({
    data: mapSupplyPayload(body),
  });

  return NextResponse.json(mapDbSupply(createdSupply), { status: 201 });
}

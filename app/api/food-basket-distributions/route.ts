import { NextRequest, NextResponse } from "next/server";
import { mapDbFoodBasketDistribution, mapFoodBasketDistributionPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "foodBaskets", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const distributions = await prisma.foodBasketDistribution.findMany({
    include: {
      beneficiary: {
        select: { name: true },
      },
      basket: {
        select: { name: true },
      },
      responsibleEmployee: {
        select: { name: true },
      },
    },
    orderBy: { distributionDate: "desc" },
  });

  return NextResponse.json(distributions.map(mapDbFoodBasketDistribution));
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "foodBaskets", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const body = await request.json();
  const distribution = await prisma.foodBasketDistribution.create({
    data: mapFoodBasketDistributionPayload({
      ...body,
      responsibleEmployeeId: body.responsibleEmployeeId || actor.id,
    }),
    include: {
      beneficiary: {
        select: { name: true },
      },
      basket: {
        select: { name: true },
      },
      responsibleEmployee: {
        select: { name: true },
      },
    },
  });

  return NextResponse.json(mapDbFoodBasketDistribution(distribution), { status: 201 });
}

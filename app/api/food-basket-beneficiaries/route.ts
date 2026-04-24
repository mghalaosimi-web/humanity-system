import { NextRequest, NextResponse } from "next/server";
import { mapDbFoodBasketBeneficiary, mapFoodBasketBeneficiaryPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "foodBaskets", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const beneficiaries = await prisma.foodBasketBeneficiary.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(beneficiaries.map(mapDbFoodBasketBeneficiary));
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "foodBaskets", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const body = await request.json();
  const beneficiary = await prisma.foodBasketBeneficiary.create({
    data: mapFoodBasketBeneficiaryPayload(body),
  });

  return NextResponse.json(mapDbFoodBasketBeneficiary(beneficiary), { status: 201 });
}

import { NextRequest, NextResponse } from "next/server";
import { mapAccountingCategoryPayload, mapDbAccountingCategory } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "foodBaskets", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const categories = await prisma.accountingCategory.findMany({
    orderBy: { name: "asc" },
  });

  return NextResponse.json(categories.map(mapDbAccountingCategory));
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "foodBaskets", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const body = await request.json();
  const category = await prisma.accountingCategory.create({
    data: mapAccountingCategoryPayload(body),
  });

  return NextResponse.json(mapDbAccountingCategory(category), { status: 201 });
}

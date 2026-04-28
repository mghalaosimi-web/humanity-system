import { NextRequest, NextResponse } from "next/server";
import { mapDbPrisoner, mapPrisonerPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "prisoners", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const prisoners = await prisma.prisoner.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(prisoners.map(mapDbPrisoner));
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "prisoners", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const body = await request.json();
  try {
    const createdPrisoner = await prisma.prisoner.create({
      data: mapPrisonerPayload(body),
    });

    return NextResponse.json(mapDbPrisoner(createdPrisoner), { status: 201 });
  } catch (error) {
    console.error("Database error during prisoner create:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء إضافة السجين إلى قاعدة البيانات." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { mapDbPharmacyRecord, mapPharmacyPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const records = await prisma.pharmacyRecord.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(records.map(mapDbPharmacyRecord));
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "pharmacy", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const body = await request.json();
  const createdRecord = await prisma.pharmacyRecord.create({
    data: mapPharmacyPayload(body),
  });

  return NextResponse.json(mapDbPharmacyRecord(createdRecord), { status: 201 });
}

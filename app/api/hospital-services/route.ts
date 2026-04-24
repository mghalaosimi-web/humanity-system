import { NextRequest, NextResponse } from "next/server";
import { mapDbHospitalService, mapHospitalServicePayload } from "@/lib/db-mappers";
import { requireApiAccess, requireManagerAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "hospitalServices", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const services = await prisma.hospitalService.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });

  return NextResponse.json(services.map(mapDbHospitalService));
}

export async function POST(request: NextRequest) {
  const actor = await requireManagerAccess(request);
  if (actor instanceof NextResponse) {
    return actor;
  }

  const body = await request.json();
  const service = await prisma.hospitalService.create({
    data: mapHospitalServicePayload(body),
  });

  return NextResponse.json(mapDbHospitalService(service), { status: 201 });
}

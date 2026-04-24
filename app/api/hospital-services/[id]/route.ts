import { NextRequest, NextResponse } from "next/server";
import { mapDbHospitalService, mapHospitalServicePayload } from "@/lib/db-mappers";
import { requireManagerAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const actor = await requireManagerAccess(request);
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const numericId = Number(id);
  const body = await request.json();

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف الخدمة غير صحيح." }, { status: 400 });
  }

  const service = await prisma.hospitalService.update({
    where: { id: numericId },
    data: mapHospitalServicePayload(body),
  });

  return NextResponse.json(mapDbHospitalService(service));
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const actor = await requireManagerAccess(request);
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { id } = await context.params;
  const numericId = Number(id);

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف الخدمة غير صحيح." }, { status: 400 });
  }

  await prisma.hospitalService.delete({
    where: { id: numericId },
  });

  return NextResponse.json({ ok: true });
}

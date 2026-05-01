import { NextRequest, NextResponse } from "next/server";
import { mapDbSupporter, mapSupporterPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "prisoners", "update");
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;
  const numericId = Number(id);
  const body = await request.json();

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }

  try {
    const updated = await prisma.supporter.update({
      where: { id: numericId },
      data: mapSupporterPayload(body),
    });
    return NextResponse.json(mapDbSupporter(updated));
  } catch (error) {
    console.error("Error updating supporter:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء تعديل الداعم." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "prisoners", "delete");
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;
  const numericId = Number(id);

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }

  try {
    await prisma.supporter.delete({ where: { id: numericId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error deleting supporter:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء حذف الداعم." }, { status: 500 });
  }
}

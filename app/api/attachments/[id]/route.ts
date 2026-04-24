import { NextRequest, NextResponse } from "next/server";
import { requireAttachmentAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const numericId = Number(id);

  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }

  const attachment = await prisma.attachment.findUnique({
    where: { id: numericId },
  });

  if (!attachment) {
    return NextResponse.json({ message: "المرفق غير موجود." }, { status: 404 });
  }

  const actor = await requireAttachmentAccess(
    request,
    "delete",
    attachment.entityType,
  );
  if (actor instanceof NextResponse) {
    return actor;
  }

  await prisma.attachment.delete({
    where: { id: numericId },
  });

  return NextResponse.json({ ok: true });
}

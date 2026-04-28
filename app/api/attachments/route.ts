import { NextRequest, NextResponse } from "next/server";
import { mapAttachmentPayload, mapDbAttachment } from "@/lib/db-mappers";
import { requireAttachmentAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const entityType = searchParams.get("entityType");
  const entityId = searchParams.get("entityId");

  const actor = await requireAttachmentAccess(request, "read", entityType);
  if (actor instanceof NextResponse) {
    return actor;
  }

  const attachments = await prisma.attachment.findMany({
    where: {
      ...(entityType ? { entityType } : {}),
      ...(entityId ? { entityId: Number(entityId) } : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(attachments.map(mapDbAttachment));
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const actor = await requireAttachmentAccess(
    request,
    "create",
    String(body.entityType ?? ""),
  );
  if (actor instanceof NextResponse) {
    return actor;
  }
  try {
    const createdAttachment = await prisma.attachment.create({
      data: mapAttachmentPayload(body),
    });

    return NextResponse.json(mapDbAttachment(createdAttachment), { status: 201 });
  } catch (error) {
    console.error("Database error during attachment create:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء إضافة المرفق." },
      { status: 500 }
    );
  }
}

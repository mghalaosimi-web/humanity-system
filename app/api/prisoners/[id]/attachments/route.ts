import { NextRequest, NextResponse } from "next/server";
import { mapDbPrisonerAttachment, mapPrisonerAttachmentPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "prisoners", "read");
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;
  const prisonerId = Number(id);

  const attachments = await prisma.prisonerAttachment.findMany({
    where: { prisonerId },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(attachments.map(mapDbPrisonerAttachment));
}

export async function POST(request: NextRequest, context: RouteContext) {
  const actor = await requireApiAccess(request, "prisoners", "create");
  if (actor instanceof NextResponse) return actor;

  const { id } = await context.params;
  const prisonerId = Number(id);
  const body = await request.json();

  try {
    const created = await prisma.prisonerAttachment.create({
      data: mapPrisonerAttachmentPayload(body, prisonerId),
    });
    return NextResponse.json(mapDbPrisonerAttachment(created), { status: 201 });
  } catch (error) {
    console.error("Error creating prisoner attachment:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء رفع المرفق." }, { status: 500 });
  }
}

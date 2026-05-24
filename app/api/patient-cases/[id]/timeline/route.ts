import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

async function requireCaseNoteAccess(request: NextRequest) {
  const actor = await requireApiAccess(request, "cases", "update").catch(() => null);
  if (!(actor instanceof NextResponse) && actor) return actor;
  return requireApiAccess(request, "cases", "create");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
  const actor = await requireCaseNoteAccess(request);
  if (actor instanceof NextResponse) return actor;
  const resolvedParams = await params;
  const caseId = Number.parseInt(resolvedParams.id, 10);
  try {
    const body = (await request.json()) as { note?: string };
    const note = String(body.note ?? "").trim();

    if (!caseId || !note) {
      return NextResponse.json({ error: "Case ID and note are required" }, { status: 400 });
    }

    const patientCase = await prisma.patientCase.findUnique({
      where: { id: caseId },
      select: { id: true },
    });

    if (!patientCase) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const timeline = await prisma.timeline.create({
      data: {
        caseId,
        action: "ملاحظة طبية",
        description: note,
        createdById: actor.id,
      },
    });

    return NextResponse.json({ data: timeline, message: "تم تسجيل الملاحظة بنجاح" }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating patient note:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create patient note" },
      { status: 500 },
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { mapDbPrisoner, mapPrisonerPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "prisoners", "update");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const numericId = Number(id);
  const body = await request.json();
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }
  try {
    const updatedPrisoner = await prisma.prisoner.update({
      where: { id: numericId },
      data: mapPrisonerPayload(body),
    });

    return NextResponse.json(mapDbPrisoner(updatedPrisoner));
  } catch (error) {
    console.error("Database error during prisoner update:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء تعديل بيانات السجين." },
      { status: 500 }
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in PUT:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "prisoners", "delete");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ message: "معرف غير صحيح." }, { status: 400 });
  }
  try {
    await prisma.prisoner.delete({
      where: { id: numericId },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Database error during prisoner delete:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء حذف السجين." },
      { status: 500 }
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in DELETE:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { mapDbPrisonerLog, mapPrisonerLogPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "prisoners", "read");
  if (actor instanceof NextResponse) return actor;
  const { id } = await context.params;
  const prisonerId = Number(id);
  const logs = await prisma.prisonerLog.findMany({
    where: { prisonerId },
    orderBy: { date: "desc" },
  });
  return NextResponse.json(logs.map(mapDbPrisonerLog));
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "prisoners", "create");
  if (actor instanceof NextResponse) return actor;
  const { id } = await context.params;
  const prisonerId = Number(id);
  const body = await request.json();
  try {
    const created = await prisma.prisonerLog.create({
      data: mapPrisonerLogPayload(body, prisonerId),
    });
    return NextResponse.json(mapDbPrisonerLog(created), { status: 201 });
  } catch (error) {
    console.error("Error creating prisoner log:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء إضافة سجل الحدث." }, { status: 500 });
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

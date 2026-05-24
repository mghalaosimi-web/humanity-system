import { NextRequest, NextResponse } from "next/server";
import { mapDbSupporter, mapSupporterPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "prisoners", "read");
  if (actor instanceof NextResponse) return actor;
  const supporters = await prisma.supporter.findMany({
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(supporters.map(mapDbSupporter));
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "prisoners", "create");
  if (actor instanceof NextResponse) return actor;
  const body = await request.json();
  try {
    const created = await prisma.supporter.create({
      data: mapSupporterPayload(body),
    });
    return NextResponse.json(mapDbSupporter(created), { status: 201 });
  } catch (error) {
    console.error("Error creating supporter:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء إضافة الداعم." }, { status: 500 });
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

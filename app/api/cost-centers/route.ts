import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import * as z from "zod";

export const runtime = "nodejs";

const costCenterSchema = z.object({
  code: z.string().min(1).optional(),
  name: z.string().min(2),
  isActive: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "finance", "read");
  if (actor instanceof NextResponse) return actor;
  try {
    const costCenters = await prisma.costCenter.findMany({
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ data: costCenters });
  } catch (error) {
    console.error("GET costCenters error:", error);
    return NextResponse.json({ error: "Failed to fetch cost centers" }, { status: 500 });
  }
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
  const actor = await requireApiAccess(request, "finance", "create");
  if (actor instanceof NextResponse) return actor;
  try {
    const body = await request.json();
    const data = costCenterSchema.parse(body);
    const code =
      data.code?.trim() ||
      data.name
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9\-_]/g, "")
        .slice(0, 32) ||
      `cc-${Date.now()}`;

    const costCenter = await prisma.costCenter.create({
      data: {
        ...data,
        code,
      },
    });

    return NextResponse.json({ data: costCenter }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid data", details: error.issues }, { status: 400 });
    }
    console.error("POST costCenter error:", error);
    return NextResponse.json({ error: "Failed to create cost center" }, { status: 500 });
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

import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { mapCasePayload, mapDbCase } from "@/lib/db-mappers";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const caseInclude = {
  approvals: {
    include: {
      approvedBy: {
        select: { name: true },
      },
    },
    orderBy: { approvedAt: "desc" as const },
  },
  expenses: {
    include: {
      spentBy: {
        select: { name: true },
      },
    },
    orderBy: { expenseDate: "desc" as const },
  },
  deathExpenses: {
    orderBy: { expenseDate: "desc" as const },
  },
  dailyReports: {
    include: {
      author: {
        select: { name: true },
      },
    },
    orderBy: { visitDate: "desc" as const },
  },
  settlements: {
    include: {
      createdBy: {
        select: { name: true },
      },
    },
    orderBy: { createdAt: "desc" as const },
    take: 1,
  },
} as const;

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "cases", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const cases = await prisma.case.findMany({
    where: { isPrisoner: false },
    include: caseInclude,
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(cases.map(mapDbCase));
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
  const actor = await requireApiAccess(request, "cases", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const body = await request.json();
  try {
    const createdCase = await prisma.case.create({
      data: mapCasePayload(body),
      include: caseInclude,
    });

    return NextResponse.json(mapDbCase(createdCase), { status: 201 });
  } catch (error) {
    console.error("Database error during case create:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء إضافة الحالة إلى قاعدة البيانات." },
      { status: 500 }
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

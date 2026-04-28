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
}

export async function POST(request: NextRequest) {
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
}

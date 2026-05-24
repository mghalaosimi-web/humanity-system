import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import * as z from "zod";

export const runtime = "nodejs";

const transactionSchema = z.object({
  transactionType: z.enum(["expense", "income", "journal"]),
  amount: z.number().positive(),
  date: z.string().optional(),
  notes: z.string().optional().default(""),
  accountId: z.number(),
  costCenterId: z.number().nullable().optional(),
  entityType: z.string().nullable().optional(),
  entityId: z.number().nullable().optional(),
});

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "finance", "read");
  if (actor instanceof NextResponse) return actor;
  const allowedRoles = ["محاسب", "مدير النظام", "مالك النظام"];
  if (!allowedRoles.includes(actor.role)) {
    return NextResponse.json({ message: "غير مصرح لك بالوصول المالي." }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const skip = parseInt(searchParams.get("skip") || "0");
  const take = parseInt(searchParams.get("take") || "20");
  const accountId = searchParams.get("accountId");
  const costCenterId = searchParams.get("costCenterId");
  try {
    const where: any = {};
    if (accountId) where.accountId = parseInt(accountId);
    if (costCenterId) where.costCenterId = parseInt(costCenterId);

    const [transactions, total] = await Promise.all([
      prisma.financialTransaction.findMany({
        where,
        skip,
        take,
        orderBy: { date: "desc" },
        include: {
          account: true,
          costCenter: true,
        },
      }),
      prisma.financialTransaction.count({ where }),
    ]);

    return NextResponse.json({ data: transactions, total });
  } catch (error) {
    console.error("GET transactions error:", error);
    return NextResponse.json({ error: "Failed to fetch transactions" }, { status: 500 });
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
  const allowedRoles = ["محاسب", "مدير النظام", "مالك النظام"];
  if (!allowedRoles.includes(actor.role)) {
    return NextResponse.json({ message: "غير مصرح لك بالوصول المالي." }, { status: 403 });
  }
  try {
    const body = await request.json();
    const data = transactionSchema.parse(body);

    const transaction = await prisma.financialTransaction.create({
      data: {
        ...data,
        date: data.date ? new Date(data.date) : new Date(),
        createdById: actor.id,
      },
      include: {
        account: true,
        costCenter: true,
      },
    });

    return NextResponse.json({ data: transaction }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid data", details: error.issues }, { status: 400 });
    }
    console.error("POST transaction error:", error);
    return NextResponse.json({ error: "Failed to create transaction" }, { status: 500 });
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

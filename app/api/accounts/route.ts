import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import * as z from "zod";

export const runtime = "nodejs";

const accountSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(2),
  type: z.enum(["asset", "liability", "equity", "revenue", "expense"]),
  parentId: z.number().nullable().optional(),
  isActive: z.boolean().default(true),
  isLeaf: z.boolean().default(true),
  level: z.number().default(1),
});

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "finance", "read");
  if (actor instanceof NextResponse) return actor;
  const allowedRoles = ["محاسب", "مدير النظام", "مالك النظام"];
  if (!allowedRoles.includes(actor.role)) {
    return NextResponse.json({ message: "غير مصرح لك بالوصول المالي." }, { status: 403 });
  }
  try {
    const accounts = await prisma.account.findMany({
      include: {
        parent: true,
        children: true,
        transactions: {
          select: {
            transactionType: true,
            amount: true,
          }
        }
      },
      orderBy: { code: "asc" },
    });

    // 1. Compute direct balances for each account
    const directBalances: Record<number, number> = {};
    for (const acc of accounts) {
      let debitSum = 0;
      let creditSum = 0;
      for (const tx of acc.transactions) {
        if (tx.transactionType === "expense" || tx.transactionType === "debit") {
          debitSum += tx.amount;
        } else if (tx.transactionType === "revenue" || tx.transactionType === "income" || tx.transactionType === "credit") {
          creditSum += tx.amount;
        }
      }

      if (acc.type === "asset" || acc.type === "expense") {
        directBalances[acc.id] = debitSum - creditSum;
      } else {
        directBalances[acc.id] = creditSum - debitSum;
      }
    }

    // 2. Build map for easy lookup
    const accountsMap = new Map<number, any>();
    for (const acc of accounts) {
      accountsMap.set(acc.id, acc);
    }

    // 3. Roll up balances recursively
    const cache: Record<number, number> = {};
    function getRolledUpBalance(accountId: number): number {
      if (cache[accountId] !== undefined) {
        return cache[accountId];
      }

      const acc = accountsMap.get(accountId);
      if (!acc) return 0;

      let balance = directBalances[accountId] || 0;

      if (acc.children && acc.children.length > 0) {
        for (const child of acc.children) {
          balance += getRolledUpBalance(child.id);
        }
      }

      const rounded = Math.round((balance + Number.EPSILON) * 100) / 100;
      cache[accountId] = rounded;
      return rounded;
    }

    // 4. Map to output structure (excluding raw transactions from payload)
    const data = accounts.map((acc) => {
      const { transactions, ...rest } = acc;
      return {
        ...rest,
        balance: getRolledUpBalance(acc.id),
      };
    });

    return NextResponse.json({ data });
  } catch (error) {
    console.error("GET accounts error:", error);
    return NextResponse.json({ error: "Failed to fetch accounts" }, { status: 500 });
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
    const data = accountSchema.parse(body);

    const account = await prisma.account.create({
      data,
    });

    return NextResponse.json({ data: account }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid data", details: error.issues }, { status: 400 });
    }
    console.error("POST account error:", error);
    return NextResponse.json({ error: "Failed to create account" }, { status: 500 });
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

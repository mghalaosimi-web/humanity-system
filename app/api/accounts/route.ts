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
  const actor = await requireApiAccess(request, "finance", "read");
  if (actor instanceof NextResponse) return actor;

  try {
    const accounts = await prisma.account.findMany({
      include: {
        parent: true,
        children: true,
      },
      orderBy: { code: "asc" },
    });
    return NextResponse.json({ data: accounts });
  } catch (error) {
    console.error("GET accounts error:", error);
    return NextResponse.json({ error: "Failed to fetch accounts" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "finance", "create");
  if (actor instanceof NextResponse) return actor;

  try {
    const body = await request.json();
    const data = accountSchema.parse(body);

    const account = await prisma.account.create({
      data,
    });

    return NextResponse.json({ data: account }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid data", details: error.errors }, { status: 400 });
    }
    console.error("POST account error:", error);
    return NextResponse.json({ error: "Failed to create account" }, { status: 500 });
  }
}

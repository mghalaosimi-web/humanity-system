import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const isManager = user.role === "مدير النظام";
  const isOwner = user.role === "مالك النظام";
  const isAdmin = user.role === "نائب المدير";

  if (!isManager && !isOwner && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const id = parseInt(resolvedParams.id);
    const log = await prisma.auditLog.findUnique({
      where: { id }
    });

    if (!log) return NextResponse.json({ error: "Audit log not found" }, { status: 404 });

    return NextResponse.json({ data: log });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch audit log details" }, { status: 500 });
  }
}

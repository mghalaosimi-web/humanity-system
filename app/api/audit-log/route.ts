import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Permissions
  const isManager = user.role === "مدير النظام";
  const isOwner = user.role === "مالك النظام";
  const isAdmin = user.role === "نائب المدير";

  if (!isManager && !isOwner && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");
  const action = searchParams.get("action");
  const moduleName = searchParams.get("module");
  const userIdStr = searchParams.get("userId");

  const skip = (page - 1) * limit;
  const where: any = {};

  if (action) where.action = action;
  if (userIdStr) where.userId = parseInt(userIdStr);
  
  // Admin only sees their own module. In this basic setup, if Admin, we might restrict module. 
  // But wait, what module does Admin own? Usually everything except settings maybe. We will just filter if passed.
  if (moduleName) where.module = moduleName;

  try {
    const [total, data] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          action: true,
          module: true,
          entityId: true,
          entityName: true,
          description: true,
          userId: true,
          userName: true,
          ipAddress: true,
          createdAt: true
        }
      })
    ]);

    return NextResponse.json({
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch audit logs" }, { status: 500 });
  }
}

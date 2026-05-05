import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { mapDbWorkflowEvent } from "@/lib/db-mappers";
import { escalateToManager } from "@/lib/workflow-server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status"); // pending, approved, rejected
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "50");
  const skip = (page - 1) * limit;

  // Only managers or owners can see all workflows, others only see theirs
  const isManager = user.role === "مدير النظام" || user.role === "نائب المدير" || user.role === "مالك النظام";

  const where: any = {};
  if (status) where.status = status;
  
  if (!isManager) {
    where.triggeredById = user.id;
  }

  try {
    const [total, events] = await Promise.all([
      prisma.workflowEvent.count({ where }),
      prisma.workflowEvent.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          triggeredBy: { select: { name: true } },
          resolvedBy: { select: { name: true } }
        }
      })
    ]);

    return NextResponse.json({
      data: events.map((e: any) => mapDbWorkflowEvent(e)),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) }
    });
  } catch (err) {
    return NextResponse.json({ error: "فشل جلب الطلبات" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const { type, action, entityId, entityType, reason, payload } = body;

    if (!type || !action || !reason) {
      return NextResponse.json({ error: "بيانات ناقصة (type, action, reason)" }, { status: 400 });
    }

    const event = await escalateToManager({
      type,
      action,
      entityId: entityId ? String(entityId) : undefined,
      entityType,
      reason,
      payload,
      user
    });

    return NextResponse.json({ data: event, message: "تم إرسال الطلب للمدير بنجاح" }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "فشل تصعيد الطلب" }, { status: 500 });
  }
}

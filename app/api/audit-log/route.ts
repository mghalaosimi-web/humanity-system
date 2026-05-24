import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

function normalizeAuditError() {
  return "تعذر تحميل سجل النشاط حاليًا.";
}

export async function GET(request: NextRequest) {
  try {
  let actor = await requireApiAccess(request, "activity", "read");
  if (actor instanceof NextResponse) {
    actor = await requireApiAccess(request, "users", "read");
    if (actor instanceof NextResponse) {
      return actor;
    }
  }
  const { searchParams } = new URL(request.url);
  const page = Math.max(Number.parseInt(searchParams.get("page") || "1", 10), 1);
  const requestedLimit = Number.parseInt(searchParams.get("limit") || String(DEFAULT_LIMIT), 10);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), MAX_LIMIT)
    : DEFAULT_LIMIT;
  const action = searchParams.get("action")?.trim() || "";
  const moduleName = searchParams.get("module")?.trim() || "";
  const userIdStr = searchParams.get("userId")?.trim() || "";
  const userId = Number.parseInt(userIdStr, 10);
  const skip = (page - 1) * limit;
  const where = {
    ...(action ? { action } : {}),
    ...(moduleName ? { module: moduleName } : {}),
    ...(Number.isFinite(userId) ? { actorId: userId } : {}),
  };
  try {
    const [total, data] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          action: true,
          module: true,
          entityId: true,
          entityName: true,
          details: true,
          actorId: true,
          actorName: true,
          actorRole: true,
          createdAt: true,
        },
      }),
    ]);

    return jsonUtf8({
      data: data.map((entry) => ({
        ...entry,
        createdAt: entry.createdAt.toISOString(),
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching audit logs:", error);
    return jsonUtf8({ error: normalizeAuditError() }, { status: 500 });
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

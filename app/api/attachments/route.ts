import { NextRequest, NextResponse } from "next/server";
import { mapDbAttachment } from "@/lib/db-mappers";
import { requireAuth } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const moduleName = searchParams.get("module");
  const entityType = searchParams.get("entityType");
  const entityId = searchParams.get("entityId");
  const category = searchParams.get("category");
  const uploadedById = searchParams.get("uploadedBy");
  const page = Number.parseInt(searchParams.get("page") || "1", 10);
  const limit = Number.parseInt(searchParams.get("limit") || "20", 10);
  const skip = (page - 1) * limit;
  const isManager = user.role === "مدير النظام";
  const isOwner = user.role === "مالك النظام";
  const isAdmin = user.role === "نائب المدير";
  const where: {
    isDeleted: false;
    module?: string;
    entityType?: string;
    entityId?: number;
    category?: string;
    uploadedById?: number;
  } = { isDeleted: false };
  if (moduleName) where.module = moduleName;
  if (entityType) where.entityType = entityType;
  if (entityId) where.entityId = Number.parseInt(entityId, 10);
  if (category) where.category = category;
  if (uploadedById) where.uploadedById = Number.parseInt(uploadedById, 10);
  if (!moduleName && !entityType && !entityId) {
    if (user.role === "صيدلي") {
      where.module = "pharmacy";
    } else if (user.role === "محاسب") {
      where.module = "finance";
    } else if (!isManager && !isOwner && !isAdmin) {
      where.uploadedById = user.id;
    }
  }
  try {
    const [total, attachments] = await Promise.all([
      prisma.attachment.count({ where }),
      prisma.attachment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: { uploadedBy: { select: { name: true } } },
      }),
    ]);

    return NextResponse.json({
      data: attachments.map(mapDbAttachment),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Failed to fetch attachments:", error);
    return NextResponse.json({ error: "تعذر جلب المرفقات" }, { status: 500 });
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

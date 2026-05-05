import { NextRequest, NextResponse } from "next/server";
import { mapDbAttachment } from "@/lib/db-mappers";
import { requireAuth } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const moduleName = searchParams.get("module");
  const entityId = searchParams.get("entityId");
  const category = searchParams.get("category");
  const uploadedById = searchParams.get("uploadedBy");
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  const skip = (page - 1) * limit;

  // Basic permission check
  const isManager = user.role === "مدير النظام";
  const isOwner = user.role === "مالك النظام";
  const isAdmin = user.role === "نائب المدير";

  const where: any = { isDeleted: false };
  if (moduleName) where.module = moduleName;
  if (entityId) where.entityId = parseInt(entityId);
  if (category) where.category = category;
  if (uploadedById) where.uploadedById = parseInt(uploadedById);

  // If user is pharmacist, restrict to pharmacy
  if (user.role === "صيدلي") {
    where.module = "pharmacy";
  } else if (user.role === "محاسب") {
    where.module = "finance";
  } else if (!isManager && !isOwner && !isAdmin) {
    // Other users might only see their own uploads or nothing
    where.uploadedById = user.id;
  }

  try {
    const [total, attachments] = await Promise.all([
      prisma.attachment.count({ where }),
      prisma.attachment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: { uploadedBy: { select: { name: true } } }
      })
    ]);

    return NextResponse.json({
      data: attachments.map(mapDbAttachment),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    return NextResponse.json({ error: "فشل جلب المرفقات" }, { status: 500 });
  }
}

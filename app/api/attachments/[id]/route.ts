import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireAttachmentAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit-server";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
  const resolvedParams = await params;
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const id = parseInt(resolvedParams.id);
    const attachment = await prisma.attachment.findUnique({
      where: { id },
      include: { uploadedBy: { select: { name: true } } }
    });

    if (!attachment || attachment.isDeleted) {
      return NextResponse.json({ error: "المرفق غير موجود" }, { status: 404 });
    }

    return NextResponse.json({ data: attachment });
  } catch (error) {
    return NextResponse.json({ error: "فشل جلب المرفق" }, { status: 500 });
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

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
  const resolvedParams = await params;
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const isManager = user.role === "مدير النظام";
  try {
    const id = parseInt(resolvedParams.id);
    const attachment = await prisma.attachment.findUnique({ where: { id } });

    if (!attachment) {
      return NextResponse.json({ error: "المرفق غير موجود" }, { status: 404 });
    }

    if (!isManager && attachment.uploadedById !== user.id) {
      return NextResponse.json({ error: "صلاحيات غير كافية لحذف هذا المرفق" }, { status: 403 });
    }

    await prisma.attachment.update({
      where: { id },
      data: { isDeleted: true }
    });

    await createAuditLog({
      action: "DELETE",
      module: "attachments",
      entityId: id,
      entityName: attachment.originalName || "مرفق",
      actor: { id: user.id, name: user.name, role: user.role },
      details: `تم حذف المرفق ${attachment.originalName}`
    });

    if (attachment.module === "cases" && attachment.entityId) {
      await prisma.timeline.create({
        data: {
          caseId: attachment.entityId,
          action: "حذف مرفق",
          description: `تم حذف مستند: ${attachment.originalName}`,
          createdById: user.id
        }
      }).catch(() => null);
    }

    return NextResponse.json({ message: "تم الحذف بنجاح" });
  } catch (error) {
    return NextResponse.json({ error: "فشل حذف المرفق" }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in DELETE:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
  const resolvedParams = await params;
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const id = parseInt(resolvedParams.id);
    const body = await request.json();
    const action = body.action;

    if (action === "primary") {
      const attachment = await prisma.attachment.findUnique({ where: { id } });
      if (!attachment) return NextResponse.json({ error: "المرفق غير موجود" }, { status: 404 });

      // Reset others in same module and entity
      if (attachment.module && attachment.entityId) {
        await prisma.attachment.updateMany({
          where: { module: attachment.module, entityId: attachment.entityId, category: attachment.category },
          data: { isPrimary: false }
        });
      }

      const updated = await prisma.attachment.update({
        where: { id },
        data: { isPrimary: true }
      });

      await createAuditLog({
        action: "UPDATE",
        module: "attachments",
        entityId: id,
        entityName: attachment.originalName || "مرفق",
        actor: { id: user.id, name: user.name, role: user.role },
        details: `تم تعيين المرفق كصورة أساسية`
      });

      return NextResponse.json({ data: updated });
    }

    return NextResponse.json({ error: "إجراء غير معروف" }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: "فشل تحديث المرفق" }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in PATCH:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

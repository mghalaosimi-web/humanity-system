import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import { join } from "path";
import { createAuditLog } from "@/lib/audit-server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess, requireAttachmentAccess, requireAuth } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { createRoleNotification } from "@/lib/services/notifications";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
];

export async function POST(request: NextRequest) {
  try {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return jsonUtf8({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const formData = await request.formData().catch((error) => {
      console.error("Upload formData parse error:", error);
      if (
        error instanceof Error &&
        error.message.toLowerCase().includes("request entity too large")
      ) {
        return "too_large";
      }

      return null;
    });

    if (formData === "too_large") {
      return jsonUtf8({ error: "حجم الصورة كبير جدًا، اختر صورة أصغر." }, { status: 413 });
    }

    if (!formData) {
      return jsonUtf8({ error: "تعذر قراءة الملف المرفوع." }, { status: 400 });
    }

    const file = formData.get("file");

    if (!(file instanceof File)) {
      return jsonUtf8({ error: "لا يوجد ملف مرفق." }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return jsonUtf8({ error: "حجم الصورة كبير جدًا، اختر صورة أصغر." }, { status: 413 });
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return jsonUtf8({ error: "نوع الملف غير مدعوم. المسموح صور أو PDF فقط." }, { status: 400 });
    }

    const moduleName = (formData.get("module") as string) || "other";
    const entityId = (formData.get("entityId") as string) || "0";
    const category = (formData.get("category") as string) || "other";
    const isPrimary = formData.get("isPrimary") === "true";
    const notes = (formData.get("notes") as string) || "";
    const entityType = (formData.get("entityType") as string) || "case";
    const entityName = (formData.get("entityName") as string) || "";
    const numericEntityId = Number.parseInt(entityId, 10) || 0;

    const attachmentAccess = await requireAttachmentAccess(request, "create", entityType).catch(() => null);
    if (attachmentAccess instanceof NextResponse) {
      const fallback = await requireApiAccess(request, "cases", "create").catch(() => null);
      if (fallback instanceof NextResponse) {
        return jsonUtf8({ error: "Unauthorized" }, { status: attachmentAccess.status || 403 });
      }
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadDir = join(process.cwd(), "public", "uploads", moduleName);
    await mkdir(uploadDir, { recursive: true });

    const fileExtension = file.name.split(".").pop() || "bin";
    const uniqueFileName = `${crypto.randomUUID()}.${fileExtension}`;
    const filePath = join(uploadDir, uniqueFileName);

    await writeFile(filePath, buffer);
    const fileUrl = `/uploads/${moduleName}/${uniqueFileName}`;

    const attachment = await prisma.attachment.create({
      data: {
        entityType,
        entityId: numericEntityId,
        title: file.name,
        fileName: uniqueFileName,
        mimeType: file.type,
        fileKind: file.type.startsWith("image/") ? "image" : "document",
        sizeBytes: file.size,
        content: fileUrl,
        originalName: file.name,
        fileUrl,
        fileType: fileExtension,
        module: moduleName,
        entityName,
        category,
        notes,
        isPrimary,
        uploadedById: user.id,
      },
    });

    await createAuditLog({
      action: "CREATE",
      module: "attachments",
      entityId: attachment.id,
      entityName: attachment.originalName || "مرفق",
      actor: { id: user.id, name: user.name, role: user.role },
      details: `رفع مرفق جديد (${category}) في وحدة ${moduleName}`,
    });

    if (moduleName === "cases" && numericEntityId > 0) {
      await prisma.timeline
        .create({
          data: {
            caseId: numericEntityId,
            action: "إضافة مرفق",
            description: `تم إرفاق مستند جديد: ${file.name} (${category})`,
            createdById: user.id,
          },
        })
        .catch(() => null);
    }

    if (category === "invoice" && file.size > 5 * 1024 * 1024) {
      await createRoleNotification("manager", {
        title: "فاتورة كبيرة مرفوعة",
        message: `تم رفع فاتورة بحجم كبير لوحدة ${moduleName}. قد تحتاج إلى مراجعة.`,
        type: "info",
        module: "finance",
        priority: "high",
        createdById: user.id,
      });
    }

    return jsonUtf8({ data: attachment }, { status: 201 });
  } catch (error) {
    console.error("Upload Error:", error);
    if (
      error instanceof Error &&
      error.message.toLowerCase().includes("request entity too large")
    ) {
      return jsonUtf8({ error: "حجم الصورة كبير جدًا، اختر صورة أصغر." }, { status: 413 });
    }

    return jsonUtf8({ error: "فشل رفع الملف." }, { status: 500 });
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

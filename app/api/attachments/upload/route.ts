import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import { join } from "path";
import { createAuditLog } from "@/lib/audit-server";
import { requireApiAccess, requireAttachmentAccess, requireAuth } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { createRoleNotification } from "@/lib/services/notifications";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export async function POST(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "لا يوجد ملف مرفق" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "حجم الملف يتجاوز الحد المسموح (10MB)" }, { status: 400 });
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json({ error: "نوع الملف غير مدعوم" }, { status: 400 });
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
        return attachmentAccess;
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

    return NextResponse.json({ data: attachment }, { status: 201 });
  } catch (error) {
    console.error("Upload Error:", error);
    return NextResponse.json({ error: "فشل رفع الملف" }, { status: 500 });
  }
}

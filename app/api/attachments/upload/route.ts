import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { v4 as uuidv4 } from "uuid";
import { createAuditLog } from "@/lib/audit-server";
import { createRoleNotification } from "@/lib/services/notifications";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
];

export async function POST(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;
    
    if (!file) {
      return NextResponse.json({ error: "لا يوجد ملف مرفق" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "حجم الملف يتجاوز الحد المسموح به (10MB)" }, { status: 400 });
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json({ error: "نوع الملف غير مدعوم" }, { status: 400 });
    }

    const module = formData.get("module") as string || "other";
    const entityId = formData.get("entityId") as string;
    const category = formData.get("category") as string || "other";
    const isPrimary = formData.get("isPrimary") === "true";
    const notes = formData.get("notes") as string;
    
    // For backward compatibility
    const entityType = formData.get("entityType") as string || "case";
    const numericEntityId = parseInt(entityId) || 0;

    // Save locally
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    
    const uploadDir = join(process.cwd(), "public", "uploads", module);
    await mkdir(uploadDir, { recursive: true });
    
    const fileExtension = file.name.split('.').pop();
    const uniqueFileName = `${uuidv4()}.${fileExtension}`;
    const filePath = join(uploadDir, uniqueFileName);
    
    await writeFile(filePath, buffer);
    const fileUrl = `/uploads/${module}/${uniqueFileName}`;

    const attachment = await prisma.attachment.create({
      data: {
        // Legacy
        entityType: entityType,
        entityId: numericEntityId,
        title: file.name,
        fileName: uniqueFileName,
        mimeType: file.type,
        fileKind: file.type.startsWith("image/") ? "image" : "document",
        sizeBytes: file.size,
        content: fileUrl, // using content as url for legacy

        // Advanced Module
        originalName: file.name,
        fileUrl: fileUrl,
        fileType: fileExtension,
        module: module,
        entityName: formData.get("entityName") as string,
        category: category,
        notes: notes,
        isPrimary: isPrimary,
        uploadedById: user.id
      }
    });

    // Audit Log
    await createAuditLog({
      action: "CREATE",
      module: "attachments",
      entityId: attachment.id,
      entityName: attachment.originalName || "مرفق",
      actor: { id: user.id, name: user.name, role: user.role },
      details: `رفع مرفق جديد (${category}) في وحدة ${module}`
    });

    // Timeline Integration for Cases
    if (module === "cases" && numericEntityId > 0) {
      await prisma.timeline.create({
        data: {
          caseId: numericEntityId,
          action: "إضافة مرفق",
          description: `تم إرفاق مستند جديد: ${file.name} (${category})`,
          createdById: user.id
        }
      }).catch(err => console.error("Timeline error:", err)); // ignore if timeline caseId doesn't match
    }

    // If it's a critical invoice, maybe notify
    if (category === "invoice" && file.size > 5 * 1024 * 1024) { // arbitrary rule for big invoices
      await createRoleNotification("manager", {
        title: "فاتورة ضخمة مرفوعة",
        message: `تم رفع فاتورة بحجم كبير لـ ${module}. قد تحتاج للمراجعة.`,
        type: "info",
        module: "finance",
        priority: "medium",
        createdById: user.id
      });
    }

    return NextResponse.json({ data: attachment }, { status: 201 });
  } catch (error) {
    console.error("Upload Error:", error);
    return NextResponse.json({ error: "فشل رفع الملف" }, { status: 500 });
  }
}

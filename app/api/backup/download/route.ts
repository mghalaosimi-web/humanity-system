import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/guards";
import { decryptBackup } from "@/lib/backup";
import { createAuditLog } from "@/lib/audit-server";
import fs from "fs/promises";
import path from "path";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const user = await getAuthenticatedUser(request);
  if (user instanceof NextResponse) return user;
  const isAuthorized = user.role === "مدير النظام" || user.role === "مالك النظام";
  if (!isAuthorized) {
    return NextResponse.json(
      { error: "ليست لديك صلاحية للوصول إلى هذه العملية." },
      { status: 403 },
    );
  }
  const { searchParams } = new URL(request.url);
  const file = searchParams.get("file");
  if (!file) {
    return NextResponse.json({ error: "اسم الملف مطلوب." }, { status: 400 });
  }
  if (file.includes("/") || file.includes("\\") || file.includes("..")) {
    return NextResponse.json({ error: "اسم ملف غير صالح." }, { status: 400 });
  }
  const isJson = file.startsWith("backup-") && file.endsWith(".json");
  const isEnc = file.startsWith("backup-") && file.endsWith(".enc");
  if (!isJson && !isEnc) {
    return NextResponse.json(
      { error: "تنسيق ملف النسخة الاحتياطية غير مدعوم." },
      { status: 400 },
    );
  }
  try {
    const filePath = path.join(process.cwd(), "backups", file);

    // Verify file existence
    try {
      await fs.access(filePath);
    } catch {
      return NextResponse.json({ error: "الملف غير موجود." }, { status: 404 });
    }

    const fileBuffer = await fs.readFile(filePath);

    let responseContent: string;
    let downloadName: string;

    if (isEnc) {
      // Decrypt before sending — decrypts to JSON string
      try {
        responseContent = decryptBackup(fileBuffer);
      } catch (decryptErr: any) {
        console.error("[backup/download] Decryption failed:", decryptErr);
        return NextResponse.json(
          { error: "فشل فك تشفير الملف. تأكد من صحة مفتاح التشفير." },
          { status: 500 },
        );
      }
      // Offer as .json even though stored as .enc
      downloadName = file.replace(/\.enc$/, ".json");
    } else {
      responseContent = fileBuffer.toString("utf8");
      downloadName = file;
    }

    // Audit log the download
    try {
      await createAuditLog({
        action: "BACKUP_DOWNLOAD",
        module: "system",
        actor: user as any,
        details: `تم تحميل النسخة الاحتياطية: ${file}`,
      });
    } catch (auditErr) {
      console.warn("[backup/download] Audit log failed (non-fatal):", auditErr);
    }

    // Serve as a downloadable JSON attachment
    return new NextResponse(responseContent, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${downloadName}"`,
      },
    });
  } catch (error: any) {
    console.error("Download backup error:", error);
    return NextResponse.json(
      { error: "فشل تحميل ملف النسخة الاحتياطية." },
      { status: 500 },
    );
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

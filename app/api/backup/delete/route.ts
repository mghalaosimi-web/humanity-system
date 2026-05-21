import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/guards";
import { createAuditLog } from "@/lib/audit-server";
import fs from "fs/promises";
import path from "path";

export const runtime = "nodejs";

export async function DELETE(request: NextRequest) {
  // 1. Authenticate user
  const user = await getAuthenticatedUser(request);
  if (user instanceof NextResponse) return user;

  // 2. Strict admin/system manager check (Owner or Manager only)
  const isAuthorized = user.role === "مدير النظام" || user.role === "مالك النظام";
  if (!isAuthorized) {
    return NextResponse.json(
      {
        error:
          "ليست لديك صلاحية لحذف النسخ الاحتياطية. هذه العملية متاحة لمدير النظام ومالك النظام فقط.",
      },
      { status: 403 },
    );
  }

  // 3. Extract and validate filename from query or JSON body
  const { searchParams } = new URL(request.url);
  let file = searchParams.get("file");

  if (!file) {
    try {
      const body = await request.json();
      file = body?.file ?? null;
    } catch {
      // ignore parse errors — file remains null
    }
  }

  if (!file || typeof file !== "string" || file.trim().length === 0) {
    return NextResponse.json({ error: "اسم الملف مطلوب." }, { status: 400 });
  }

  file = file.trim();

  // Prevent directory traversal attacks
  if (file.includes("/") || file.includes("\\") || file.includes("..")) {
    return NextResponse.json({ error: "اسم ملف غير صالح." }, { status: 400 });
  }

  // Restrict to backup files only (json or enc)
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

    // Verify file existence before deletion
    try {
      await fs.access(filePath);
    } catch {
      return NextResponse.json({ error: "الملف غير موجود." }, { status: 404 });
    }

    // Delete the file
    await fs.unlink(filePath);

    // Audit log the deletion
    try {
      await createAuditLog({
        action: "BACKUP_DELETE",
        module: "system",
        actor: user as any,
        details: `تم حذف النسخة الاحتياطية: ${file}`,
      });
    } catch (auditErr) {
      console.warn("[backup/delete] Audit log failed (non-fatal):", auditErr);
    }

    return NextResponse.json({
      success: true,
      message: `تم حذف النسخة الاحتياطية "${file}" بنجاح.`,
    });
  } catch (error: any) {
    console.error("Delete backup error:", error);
    return NextResponse.json(
      { error: "فشل حذف ملف النسخة الاحتياطية." },
      { status: 500 },
    );
  }
}

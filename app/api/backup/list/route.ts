import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/guards";
import { isEncryptionEnabled } from "@/lib/backup";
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
  try {
    const backupDir = path.join(process.cwd(), "backups");

    // Ensure the directory exists
    await fs.mkdir(backupDir, { recursive: true });

    const files = await fs.readdir(backupDir);
    const backups = [];

    for (const file of files) {
      const isJson = file.startsWith("backup-") && file.endsWith(".json");
      const isEnc = file.startsWith("backup-") && file.endsWith(".enc");

      if (!isJson && !isEnc) continue;

      const filePath = path.join(backupDir, file);
      const stats = await fs.stat(filePath);

      backups.push({
        filename: file,
        size: stats.size,
        createdAt: stats.mtime.toISOString(),
        encrypted: isEnc,
      });
    }

    // Sort backups: newest first
    backups.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return NextResponse.json({
      backups,
      encryptionEnabled: isEncryptionEnabled(),
    });
  } catch (error: any) {
    console.error("Listing backups error:", error);
    return NextResponse.json(
      { error: "تعذر تحميل قائمة النسخ الاحتياطية." },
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

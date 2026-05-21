import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/guards";
import fs from "fs/promises";
import path from "path";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  // 1. Authenticate user
  const user = await getAuthenticatedUser(request);
  if (user instanceof NextResponse) return user;

  // 2. Strict admin/system manager check
  const isAuthorized = user.role === "مدير النظام" || user.role === "مالك النظام";
  if (!isAuthorized) {
    return NextResponse.json(
      { error: "ليست لديك صلاحية للوصول إلى هذه العملية." },
      { status: 403 }
    );
  }

  // 3. Extract and validate filename
  const { searchParams } = new URL(request.url);
  const file = searchParams.get("file");

  if (!file) {
    return NextResponse.json(
      { error: "اسم الملف مطلوب." },
      { status: 400 }
    );
  }

  // Prevent directory traversal attacks
  if (file.includes("/") || file.includes("\\") || file.includes("..")) {
    return NextResponse.json(
      { error: "اسم ملف غير صالح." },
      { status: 400 }
    );
  }

  // Restrict to backup JSON files only
  if (!file.startsWith("backup-") || !file.endsWith(".json")) {
    return NextResponse.json(
      { error: "تنسيق ملف النسخة الاحتياطية غير مدعوم." },
      { status: 400 }
    );
  }

  try {
    const filePath = path.join(process.cwd(), "backups", file);

    // Verify file existence
    try {
      await fs.access(filePath);
    } catch {
      return NextResponse.json(
        { error: "الملف غير موجود." },
        { status: 404 }
      );
    }

    const fileBuffer = await fs.readFile(filePath);

    // Serve file as a downloadable attachment
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${file}"`,
      },
    });
  } catch (error: any) {
    console.error("Download backup error:", error);
    return NextResponse.json(
      { error: "فشل تحميل ملف النسخة الاحتياطية." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/guards";
import { runPrismaBackup } from "@/lib/backup";
import { createAuditLog } from "@/lib/audit-server";

export const runtime = "nodejs";

async function handleBackup(request: NextRequest) {
  // 1. Authenticate user
  const user = await getAuthenticatedUser(request);
  if (user instanceof NextResponse) return user;

  // 2. Strict admin/system manager fallback check (Owner or Manager)
  const isAuthorized = user.role === "مدير النظام" || user.role === "مالك النظام";
  if (!isAuthorized) {
    return NextResponse.json(
      { error: "ليست لديك صلاحية للوصول إلى هذه العملية. هذه العملية متاحة لمدير النظام ومالك النظام فقط." },
      { status: 403 }
    );
  }

  try {
    // 3. Run the Prisma JSON backup
    const result = await runPrismaBackup(user as any);

    // 4. Create an audit log entry
    await createAuditLog({
      action: "BACKUP_CREATE",
      module: "system",
      actor: user as any,
      details: `تم إنشاء نسخة احتياطية يدوية بنجاح باسم ${result.fileName}. عدد الجداول المضمنة: ${result.metadata.tablesIncluded.length}`,
    });

    return NextResponse.json({
      success: true,
      message: "تم إنشاء النسخة الاحتياطية بنجاح.",
      fileName: result.fileName,
      metadata: result.metadata,
    });
  } catch (error: any) {
    console.error("Manual Backup creation error:", error);
    return NextResponse.json(
      { error: "حدث خطأ داخلي أثناء إنشاء النسخة الاحتياطية." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return handleBackup(request);
}

export async function GET(request: NextRequest) {
  return handleBackup(request);
}

import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/guards";
import { runPrismaBackup } from "@/lib/backup";
import { createAuditLog } from "@/lib/audit-server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
  const user = await getAuthenticatedUser(request);
  if (user instanceof NextResponse) return user;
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

    const driveStatus = result.googleDriveUploaded ? "وتمت مزامنتها مع Google Drive بنجاح" : "ولم تتم المزامنة مع Google Drive";
    await createAuditLog({
      action: "BACKUP_CREATE",
      module: "system",
      actor: user as any,
      details: `تم إنشاء نسخة احتياطية يدوية بنجاح باسم ${result.fileName} ${driveStatus}.`,
    });

    return NextResponse.json({
      success: true,
      message: "تم إنشاء النسخة الاحتياطية بنجاح.",
      fileName: result.fileName,
      metadata: result.metadata,
      encrypted: result.encrypted,
      googleDriveUploaded: result.googleDriveUploaded,
    });
  } catch (error: any) {
    console.error("Backup creation error:", error);
    return NextResponse.json(
      { error: "حدث خطأ داخلي أثناء إنشاء النسخة الاحتياطية." },
      { status: 500 }
    );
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

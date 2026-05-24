import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { getAuthenticatedUser } from "@/lib/guards";
import { getEffectivePermissionKeysForUser } from "@/lib/user-access";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const user = await getAuthenticatedUser(request, { allowPending: true });
  if (user instanceof NextResponse) {
    return user;
  }
  const effectivePermissionKeys = await getEffectivePermissionKeysForUser({
    id: user.id,
    role: user.role,
  });
  const allowedModules = Array.from(
    new Set(
      effectivePermissionKeys
        .filter((key) => key.endsWith(".view"))
        .map((key) => key.split(".")[0]),
    ),
  );
  const responseData = {
    ...user,
    allowedModules,
    mobilePermissions: effectivePermissionKeys,
    permissionKeys: effectivePermissionKeys,
  };
  return jsonUtf8(responseData);
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { getAuthenticatedUser } from "@/lib/guards";
import { getEffectivePermissionKeysForUser } from "@/lib/user-access";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request, { allowPending: true });
  if (user instanceof NextResponse) {
    return user;
  }

  // Dynamically calculate allowedModules and flat permissions for external clients (like Flutter app)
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

  // Attach them directly to the response object for Mobile App compatibility
  const responseData = {
    ...user,
    allowedModules,
    mobilePermissions: effectivePermissionKeys,
    permissionKeys: effectivePermissionKeys,
  };

  return jsonUtf8(responseData);
}

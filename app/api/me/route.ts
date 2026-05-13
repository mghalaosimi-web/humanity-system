import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { getAuthenticatedUser } from "@/lib/guards";
import { buildSessionForUser } from "@/lib/session";
import { getEffectivePermissionKeysForUser } from "@/lib/user-access";
import type { AppSection } from "@/types/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request, { allowPending: true });
  if (user instanceof NextResponse) {
    return user;
  }

  const { session } = await buildSessionForUser({
    id: user.id,
    employeeNumber: user.employeeNumber,
    name: user.name,
    username: user.username,
    phone: user.phone,
    role: user.role,
    jobTitle: user.jobTitle,
    branch: user.branch,
    department: user.department,
    accountStatus: user.accountStatus,
    phoneVerified: user.phoneVerified,
    firstLoginCompleted: user.firstLoginCompleted,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt ?? null,
    profileImageUrl: user.profileImageUrl ?? null,
    permissions: (user.permissions ?? []).map((permission) => ({
      id: permission.id,
      userId: permission.userId,
      module: permission.module as AppSection,
      canRead: permission.canRead,
      canCreate: permission.canCreate,
      canUpdate: permission.canUpdate,
      canDelete: permission.canDelete,
      canApprove: permission.canApprove,
      canExport: permission.canExport,
      createdAt: permission.createdAt,
      updatedAt: permission.updatedAt,
    })),
  });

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
    ...session,
    allowedModules,
    mobilePermissions: effectivePermissionKeys,
    permissionKeys: effectivePermissionKeys,
  };

  return jsonUtf8(responseData);
}

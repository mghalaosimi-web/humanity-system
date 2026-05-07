import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { getAuthenticatedUser } from "@/lib/guards";
import { buildSessionForUser } from "@/lib/session";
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
  const allowedModules = (user.permissions ?? [])
    .filter(p => p.canRead)
    .map(p => p.module);
  
  const flatPermissions: string[] = [];
  (user.permissions ?? []).forEach(p => {
    if (p.canRead) flatPermissions.push(`${p.module}.view`);
    if (p.canCreate) flatPermissions.push(`${p.module}.create`);
    if (p.canUpdate) flatPermissions.push(`${p.module}.edit`);
    if (p.canDelete) flatPermissions.push(`${p.module}.delete`);
    if (p.canApprove) flatPermissions.push(`${p.module}.approve`);
    if (p.canExport) flatPermissions.push(`${p.module}.export`);
    // Example for dispensing/distribute depending on module
    if (p.module === 'pharmacy' && p.canCreate) flatPermissions.push('pharmacy.dispense');
  });

  // Attach them directly to the response object for Mobile App compatibility
  const responseData = {
    ...session,
    allowedModules,
    mobilePermissions: flatPermissions, // Use mobilePermissions to not conflict with AuthSession.permissions array
  };

  return jsonUtf8(responseData);
}

import { NextRequest, NextResponse } from "next/server";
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
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    permissions: user.permissions.map((permission) => ({
      id: permission.id,
      userId: permission.userId,
      module: permission.module as AppSection,
      canRead: permission.canRead,
      canCreate: permission.canCreate,
      canUpdate: permission.canUpdate,
      canDelete: permission.canDelete,
      canApprove: permission.canApprove,
      canExport: permission.canExport,
      createdAt: permission.createdAt.toISOString(),
      updatedAt: permission.updatedAt.toISOString(),
    })),
  });

  return NextResponse.json(session);
}

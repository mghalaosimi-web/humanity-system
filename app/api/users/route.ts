import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { userCreateSchema } from "@/lib/validators/user";

export const runtime = "nodejs";

function mapPermission(permission: {
  id: number;
  userId: number;
  module: string;
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    ...permission,
    createdAt: permission.createdAt.toISOString(),
    updatedAt: permission.updatedAt.toISOString(),
  };
}

function mapUser(user: {
  id: number;
  employeeNumber: string;
  name: string;
  username: string;
  phone: string;
  email: string | null;
  role: string;
  jobTitle: string;
  branch: string;
  department: string;
  employmentStatus: string;
  accountStatus: string;
  phoneVerified: boolean;
  firstLoginCompleted: boolean;
  mustChangePassword: boolean;
  approvalNotes: string | null;
  notes: string | null;
  lastLoginAt: Date | null;
  profileImageUrl: string | null;
  createdAt: Date;
  permissions: Array<{
    id: number;
    userId: number;
    module: string;
    canRead: boolean;
    canCreate: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canApprove: boolean;
    canExport: boolean;
    createdAt: Date;
    updatedAt: Date;
  }>;
}) {
  return {
    id: user.id,
    employeeNumber: user.employeeNumber,
    name: user.name,
    username: user.username,
    phone: user.phone,
    email: user.email,
    role: user.role,
    jobTitle: user.jobTitle,
    branch: user.branch,
    department: user.department,
    employmentStatus: user.employmentStatus,
    accountStatus: user.accountStatus,
    phoneVerified: user.phoneVerified,
    firstLoginCompleted: user.firstLoginCompleted,
    mustChangePassword: user.mustChangePassword,
    approvalNotes: user.approvalNotes,
    notes: user.notes,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    profileImageUrl: user.profileImageUrl,
    createdAt: user.createdAt.toISOString(),
    permissions: user.permissions.map(mapPermission),
  };
}

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "users", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      permissions: true,
    },
  });

  return NextResponse.json(users.map(mapUser));
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "users", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const body = await request.json();
  const parsed = userCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "بيانات الموظف غير صالحة." },
      { status: 400 },
    );
  }

  const payload = parsed.data;
  const username = payload.username.trim().toLowerCase();
  const passwordHash = await hashPassword(payload.password?.trim() || "123456");
  const count = await prisma.user.count();

  try {
    const createdUser = await prisma.user.create({
      data: {
        employeeNumber: `EMP-${String(count + 1).padStart(4, "0")}`,
        name: payload.name.trim(),
        username,
        password: passwordHash,
        phone: payload.phone.trim(),
        email: payload.email?.trim() || null,
        role: payload.role,
        jobTitle: payload.jobTitle?.trim() || "",
        branch: payload.branch.trim(),
        department: payload.department.trim(),
        employmentStatus: payload.employmentStatus ?? "على رأس العمل",
        accountStatus: payload.accountStatus ?? "جديد",
        phoneVerified: payload.phoneVerified ?? false,
        firstLoginCompleted: payload.firstLoginCompleted ?? false,
        mustChangePassword: payload.mustChangePassword ?? true,
        approvalNotes: payload.approvalNotes?.trim() || null,
        notes: payload.notes?.trim() || null,
        profileImageUrl: payload.profileImageUrl?.trim() || null,
        permissions: payload.permissions?.length
          ? {
              create: payload.permissions.map((permission) => ({
                module: permission.module,
                canRead: permission.canRead,
                canCreate: permission.canCreate,
                canUpdate: permission.canUpdate,
                canDelete: permission.canDelete,
                canApprove: permission.canApprove,
                canExport: permission.canExport,
              })),
            }
          : undefined,
      },
      include: {
        permissions: true,
      },
    });

    return NextResponse.json(mapUser(createdUser), { status: 201 });
  } catch (error) {
    console.error("Database error:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء الاتصال بقاعدة البيانات. تأكد من إعدادات الاتصال." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { createAuditLog } from "@/lib/audit-server";
import { getAuthenticatedUser, requireApiAccess } from "@/lib/guards";
import { hashPassword } from "@/lib/password";
import { MANAGER_ROLE, OWNER_ROLE } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { countActiveInvites, createUserInvite } from "@/lib/user-invites";
import { mapStatusKeyToValue } from "@/lib/user-status";
import {
  actorHasAnyPermissionKey,
  findRoleDefinitionByName,
  getRoleTemplateByName,
  saveUserPermissionOverride,
  syncUserDerivedPermissions,
  type PermissionKey,
} from "@/lib/user-access";
import { userCreateSchema } from "@/lib/validators/user";

export const runtime = "nodejs";

const DEFAULT_USERS_LIMIT = 60;
const MAX_USERS_LIMIT = 120;

type RawPermission = {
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
};

type RawUser = {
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
  permissions?: RawPermission[];
};

function mapPermission(permission: RawPermission) {
  return {
    id: permission.id,
    userId: permission.userId,
    module: permission.module,
    canRead: permission.canRead,
    canCreate: permission.canCreate,
    canUpdate: permission.canUpdate,
    canDelete: permission.canDelete,
    canApprove: permission.canApprove,
    canExport: permission.canExport,
    createdAt: permission.createdAt.toISOString(),
    updatedAt: permission.updatedAt.toISOString(),
  };
}

function summarizePermissions(permissions: RawPermission[]) {
  const readableModules = permissions
    .filter((permission) => permission.canRead)
    .map((permission) => permission.module);

  return {
    modulesCount: permissions.length,
    readableModules,
    readableCount: readableModules.length,
  };
}

function mapUser(user: RawUser) {
  const permissions = user.permissions ?? [];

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
    permissions: permissions.map(mapPermission),
    permissionsSummary: summarizePermissions(permissions),
  };
}

function containsInsensitive(value: string) {
  return {
    contains: value,
    mode: "insensitive" as const,
  };
}

function buildStatusCounters(
  records: Array<{
    accountStatus: string;
    employmentStatus: string;
  }>,
) {
  let active = 0;
  let suspended = 0;
  let pending = 0;
  let temporarilyLocked = 0;

  for (const record of records) {
    const accountStatus = record.accountStatus || "";
    const employmentStatus = record.employmentStatus || "";

    if (accountStatus.includes("نش")) {
      active += 1;
    }

    if (accountStatus.includes("موقوف")) {
      suspended += 1;
    }

    if (
      accountStatus.includes("جديد") ||
      accountStatus.includes("بانتظار") ||
      accountStatus.includes("موافقة")
    ) {
      pending += 1;
    }

    if (accountStatus.includes("مقفل") || employmentStatus.includes("مؤقت")) {
      temporarilyLocked += 1;
    }
  }

  return {
    active,
    suspended,
    pending,
    temporarilyLocked,
  };
}

function normalizeUsersError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("prisma")) {
    return "تعذر تحميل المستخدمين حاليًا. يرجى المحاولة بعد لحظات.";
  }

  return "تعذر تحميل المستخدمين حاليًا. يرجى المحاولة بعد لحظات.";
}

export async function GET(request: NextRequest) {
  try {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }
  const canViewUsers =
    actor.role === OWNER_ROLE ||
    actor.role === MANAGER_ROLE ||
    (await actorHasAnyPermissionKey(actor, ["users.view", "users.managePermissions"]));
  if (!canViewUsers) {
    return jsonUtf8({ error: "ليس لديك صلاحية لعرض المستخدمين." }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  const role = searchParams.get("role")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const department = searchParams.get("department")?.trim() || "";
  const pageParam = Number.parseInt(searchParams.get("page") || "", 10);
  const takeParam = Number.parseInt(searchParams.get("take") || "", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const take =
    Number.isFinite(takeParam) && takeParam > 0
      ? Math.min(takeParam, MAX_USERS_LIMIT)
      : DEFAULT_USERS_LIMIT;
  const skip = (page - 1) * take;
  const where = {
    ...(role ? { role: containsInsensitive(role) } : {}),
    ...(status ? { accountStatus: containsInsensitive(status) } : {}),
    ...(department ? { department: containsInsensitive(department) } : {}),
    ...(q
      ? {
          OR: [
            { name: containsInsensitive(q) },
            { username: containsInsensitive(q) },
            { email: containsInsensitive(q) },
            { phone: containsInsensitive(q) },
            { employeeNumber: containsInsensitive(q) },
            { role: containsInsensitive(q) },
            { department: containsInsensitive(q) },
            { jobTitle: containsInsensitive(q) },
            { branch: containsInsensitive(q) },
          ],
        }
      : {}),
  };
  try {
    const [
      users,
      filteredTotal,
      totalUsers,
      activeUsers,
      suspendedUsers,
      pendingUsers,
      temporarilyLockedUsers,
      roles,
      statuses,
      departments,
      openInvites,
    ] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: [{ accountStatus: "asc" }, { name: "asc" }],
        skip,
        take,
        select: {
          id: true,
          employeeNumber: true,
          name: true,
          username: true,
          phone: true,
          email: true,
          role: true,
          jobTitle: true,
          branch: true,
          department: true,
          employmentStatus: true,
          accountStatus: true,
          phoneVerified: true,
          firstLoginCompleted: true,
          mustChangePassword: true,
          approvalNotes: true,
          notes: true,
          lastLoginAt: true,
          profileImageUrl: true,
          createdAt: true,
        },
      }),
      prisma.user.count({ where }),
      prisma.user.count(),
      prisma.user.count({
        where: {
          accountStatus: {
            in: ["نشط", "active", "Active"],
          },
        },
      }),
      prisma.user.count({
        where: {
          accountStatus: {
            in: ["موقوف", "suspended", "Suspended"],
          },
        },
      }),
      prisma.user.count({
        where: {
          accountStatus: {
            in: [
              "جديد",
              "بانتظار التحقق",
              "بانتظار موافقة مدير النظام",
              "pending",
            ],
          },
        },
      }),
      prisma.user.count({
        where: {
          OR: [
            { accountStatus: { contains: "مقفل" } },
            { accountStatus: { contains: "locked" } },
            { employmentStatus: { contains: "مؤقت" } },
          ],
        },
      }),
      prisma.user.groupBy({
        by: ["role"],
        orderBy: {
          role: "asc",
        },
      }),
      prisma.user.groupBy({
        by: ["accountStatus"],
        orderBy: {
          accountStatus: "asc",
        },
      }),
      prisma.user.groupBy({
        by: ["department"],
        where: {
          department: {
            not: "",
          },
        },
        orderBy: {
          department: "asc",
        },
      }),
      countActiveInvites(),
    ]);
    const totalPages = Math.max(1, Math.ceil(filteredTotal / take));

    return jsonUtf8({
      data: users.map(mapUser),
      meta: {
        page,
        limit: take,
        total: filteredTotal,
        totalPages,
        count: users.length,
        stats: {
          totalUsers,
          activeUsers,
          suspendedUsers,
          pendingUsers,
          temporarilyLockedUsers,
          rolesCount: roles.length,
          openInvites,
        },
        filterOptions: {
          roles: roles.map((item) => item.role).filter(Boolean),
          statuses: statuses.map((item) => item.accountStatus).filter(Boolean),
          departments: departments.map((item) => item.department).filter(Boolean),
        },
      },
    });
  } catch (error) {
    console.error("Error fetching users:", error);
    return jsonUtf8({ error: normalizeUsersError(error) }, { status: 500 });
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

export async function POST(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "users", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const parsed = userCreateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonUtf8(
        { message: parsed.error.issues[0]?.message ?? "بيانات المستخدم غير صالحة." },
        { status: 400 },
      );
    }

    const payload = parsed.data;
    const username = payload.username.trim().toLowerCase();
    const existing = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });

    if (existing) {
      return jsonUtf8({ message: "اسم المستخدم مستخدم بالفعل" }, { status: 409 });
    }

    const roleName = payload.role.trim();
    if (roleName === "مالك النظام" && actor.role !== "مالك النظام") {
      return jsonUtf8(
        { message: "لا يمكن إنشاء مالك نظام إلا من خلال مالك النظام." },
        { status: 403 },
      );
    }
    if (
      roleName === "مدير النظام" &&
      actor.role !== "مالك النظام" &&
      actor.role !== "مدير النظام"
    ) {
      return jsonUtf8(
        { message: "لا يمكن إنشاء مدير النظام إلا من جهة إدارية أعلى." },
        { status: 403 },
      );
    }

    const passwordMode = String(body.passwordMode || "temporary");
    const temporaryPassword = String(body.temporaryPassword || "").trim();
    const permissionKeys = Array.isArray(body.permissionKeys)
      ? (body.permissionKeys.filter((item): item is string => typeof item === "string") as PermissionKey[])
      : [];
    const roleDefinition =
      (await findRoleDefinitionByName(roleName)) ?? getRoleTemplateByName(roleName);
    const rolePermissionKeys = roleDefinition?.permissionKeys ?? ["dashboard.view"];
    const selectedKeys = permissionKeys.length > 0 ? permissionKeys : rolePermissionKeys;

    if (passwordMode === "temporary" && temporaryPassword.length < 8) {
      return jsonUtf8(
        { message: "كلمة المرور المؤقتة يجب ألا تقل عن 8 أحرف." },
        { status: 400 },
      );
    }

    if (selectedKeys.length === 0) {
      return jsonUtf8(
        { message: "لا يمكن إنشاء مستخدم بدون صلاحيات ظاهرة." },
        { status: 400 },
      );
    }

    const passwordHash = await hashPassword(
      passwordMode === "temporary" ? temporaryPassword : crypto.randomUUID(),
    );
    const count = await prisma.user.count();
    const accountStatus = mapStatusKeyToValue(
      passwordMode === "invite"
        ? "pending"
        : String(body.accountStatus || payload.accountStatus || "active"),
    );

    const createdUser = await prisma.user.create({
      data: {
        employeeNumber: `EMP-${String(count + 1).padStart(4, "0")}`,
        name: payload.name.trim(),
        username,
        password: passwordHash,
        phone: payload.phone?.trim() || "",
        email: payload.email?.trim() || null,
        role: roleName,
        jobTitle: payload.jobTitle?.trim() || "",
        branch: payload.branch?.trim() || "الإدارة العامة",
        department: payload.department?.trim() || "الإدارة العامة",
        employmentStatus: payload.employmentStatus?.trim() || "على رأس العمل",
        accountStatus,
        phoneVerified: passwordMode === "temporary",
        firstLoginCompleted: passwordMode === "temporary",
        mustChangePassword: passwordMode === "temporary",
        approvalNotes: payload.approvalNotes?.trim() || null,
        notes: payload.notes?.trim() || null,
        profileImageUrl: payload.profileImageUrl?.trim() || null,
      },
      select: {
        id: true,
        employeeNumber: true,
        name: true,
        username: true,
        phone: true,
        email: true,
        role: true,
        jobTitle: true,
        branch: true,
        department: true,
        employmentStatus: true,
        accountStatus: true,
        phoneVerified: true,
        firstLoginCompleted: true,
        mustChangePassword: true,
        approvalNotes: true,
        notes: true,
        lastLoginAt: true,
        profileImageUrl: true,
        createdAt: true,
        permissions: {
          orderBy: { module: "asc" },
          select: {
            id: true,
            userId: true,
            module: true,
            canRead: true,
            canCreate: true,
            canUpdate: true,
            canDelete: true,
            canApprove: true,
            canExport: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    const roleSet = new Set(rolePermissionKeys);
    const selectedSet = new Set(selectedKeys);
    const grants = Array.from(selectedSet).filter((key) => !roleSet.has(key)) as PermissionKey[];
    const revokes = Array.from(roleSet).filter((key) => !selectedSet.has(key)) as PermissionKey[];

    if (grants.length > 0 || revokes.length > 0) {
      await saveUserPermissionOverride(
        {
          userId: createdUser.id,
          grants,
          revokes,
        },
        actor,
      );
    } else {
      await syncUserDerivedPermissions(createdUser.id);
    }

    let invitation: { inviteLink: string; expiresAt: string } | null = null;
    if (passwordMode === "invite") {
      invitation = await createUserInvite({
        userId: createdUser.id,
        type: "invite",
        createdById: actor.id,
      });
    }

    await createAuditLog({
      action: "USER_CREATED",
      module: "users",
      entityType: "user",
      entityId: createdUser.id,
      entityName: createdUser.name,
      actor,
      details: `تم إنشاء المستخدم ${createdUser.name}.`,
      newValues: {
        username: createdUser.username,
        role: createdUser.role,
        accountStatus: createdUser.accountStatus,
      },
    });

    await createAuditLog({
      action: "USER_PERMISSIONS_ASSIGNED",
      module: "users",
      entityType: "user",
      entityId: createdUser.id,
      entityName: createdUser.name,
      actor,
      details: `تم تعيين صلاحيات المستخدم ${createdUser.name}.`,
      newValues: {
        permissionsCount: selectedKeys.length,
      },
    });

    if (invitation) {
      await createAuditLog({
        action: "USER_INVITE_CREATED",
        module: "users",
        entityType: "user",
        entityId: createdUser.id,
        entityName: createdUser.name,
        actor,
        details: `تم إنشاء رابط دعوة للمستخدم ${createdUser.name}.`,
        newValues: {
          expiresAt: invitation.expiresAt,
        },
      });
    }

    return jsonUtf8(
      {
        data: mapUser(createdUser),
        meta: {
          inviteLink: invitation?.inviteLink ?? null,
          inviteExpiresAt: invitation?.expiresAt ?? null,
          permissionKeys: selectedKeys,
          passwordMode,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes("unique")) {
      return jsonUtf8({ error: "اسم المستخدم مستخدم بالفعل" }, { status: 409 });
    }
    console.error("Error creating user:", error);
    return jsonUtf8({ error: "تعذر إنشاء المستخدم حاليًا." }, { status: 500 });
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

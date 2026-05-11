import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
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
  permissions: RawPermission[];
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
  const readableModules = permissions.filter((permission) => permission.canRead).map((permission) => permission.module);

  return {
    modulesCount: permissions.length,
    readableModules,
    readableCount: readableModules.length,
  };
}

function mapUser(user: RawUser) {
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
    permissionsSummary: summarizePermissions(user.permissions),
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

    if (employmentStatus.includes("مؤقت")) {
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
  const actor = await requireApiAccess(request, "users", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  const role = searchParams.get("role")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const takeParam = Number.parseInt(searchParams.get("take") || "", 10);
  const take =
    Number.isFinite(takeParam) && takeParam > 0
      ? Math.min(takeParam, MAX_USERS_LIMIT)
      : DEFAULT_USERS_LIMIT;

  const where = {
    ...(role ? { role } : {}),
    ...(status ? { accountStatus: status } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q } },
            { username: { contains: q } },
            { email: { contains: q } },
            { phone: { contains: q } },
            { employeeNumber: { contains: q } },
            { department: { contains: q } },
            { jobTitle: { contains: q } },
            { branch: { contains: q } },
          ],
        }
      : {}),
  };

  try {
    const [users, statsSource, roles] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        orderBy: [{ accountStatus: "asc" }, { name: "asc" }],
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
      }),
      prisma.user.findMany({
        select: {
          accountStatus: true,
          employmentStatus: true,
        },
      }),
      prisma.user.groupBy({
        by: ["role"],
        orderBy: {
          role: "asc",
        },
      }),
    ]);

    const counters = buildStatusCounters(statsSource);

    return jsonUtf8({
      data: users.map(mapUser),
      meta: {
        limit: take,
        count: users.length,
        stats: {
          totalUsers: statsSource.length,
          activeUsers: counters.active,
          suspendedUsers: counters.suspended,
          pendingUsers: counters.pending,
          temporarilyLockedUsers: counters.temporarilyLocked,
          rolesCount: roles.length,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching users:", error);
    return jsonUtf8({ error: normalizeUsersError(error) }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "users", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }

  try {
    const body = await request.json();
    const parsed = userCreateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonUtf8(
        { message: parsed.error.issues[0]?.message ?? "بيانات المستخدم غير صالحة." },
        { status: 400 },
      );
    }

    const payload = parsed.data;
    const username = payload.username.trim().toLowerCase();
    const passwordHash = await hashPassword(payload.password?.trim() || "123456");
    const count = await prisma.user.count();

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

    return jsonUtf8({ data: mapUser(createdUser) }, { status: 201 });
  } catch (error) {
    console.error("Error creating user:", error);
    return jsonUtf8({ error: "تعذر إنشاء المستخدم حاليًا." }, { status: 500 });
  }
}

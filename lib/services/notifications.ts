import { prisma } from "@/lib/prisma";

export interface CreateNotificationParams {
  title: string;
  message: string;
  type?: "info" | "success" | "warning" | "danger" | "approval" | "finance" | "pharmacy" | "patient" | "system";
  module?: "patients" | "cases" | "finance" | "pharmacy" | "stock" | "approvals" | "system";
  priority?: "low" | "normal" | "high" | "urgent";
  userId?: number;
  roleTarget?: string;
  relatedType?: string;
  relatedId?: string;
  actionUrl?: string;
  createdById?: number;
}

export async function createNotification(params: CreateNotificationParams) {
  try {
    return await prisma.notification.create({
      data: {
        title: params.title,
        message: params.message,
        type: params.type || "info",
        module: params.module || "system",
        priority: params.priority || "normal",
        userId: params.userId,
        roleTarget: params.roleTarget,
        relatedType: params.relatedType,
        relatedId: params.relatedId,
        actionUrl: params.actionUrl,
        createdById: params.createdById
      }
    });
  } catch (error) {
    console.error("Failed to create notification:", error);
    return null;
  }
}

export async function createRoleNotification(roleTarget: string, params: Omit<CreateNotificationParams, 'roleTarget' | 'userId'>) {
  return createNotification({ ...params, roleTarget });
}

export async function markAsRead(id: number, userId: number) {
  return prisma.notification.updateMany({
    where: { id, OR: [{ userId }, { roleTarget: { not: null } }] },
    data: { isRead: true, readAt: new Date() }
  });
}

export async function markAllAsRead(userId: number, role: string) {
  return prisma.notification.updateMany({
    where: {
      isRead: false,
      OR: [
        { userId },
        { roleTarget: role },
        { roleTarget: "all" }
      ]
    },
    data: { isRead: true, readAt: new Date() }
  });
}

export async function getUserNotifications(userId: number, role: string) {
  return prisma.notification.findMany({
    where: {
      OR: [
        { userId },
        { roleTarget: role },
        { roleTarget: "all" },
        // Add specific fallbacks for roles
        ...(role === "manager" ? [{ priority: { in: ["high", "urgent"] } }] : [])
      ]
    },
    orderBy: [
      { isRead: 'asc' },
      { createdAt: 'desc' }
    ],
    take: 100
  });
}

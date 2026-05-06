import { prisma } from "@/lib/prisma";
import { createRoleNotification } from "@/lib/services/notifications";
import { createAuditLog } from "@/lib/audit-server";
import { AuthSession } from "@/types/auth";
import { DbWorkflowEvent, mapDbWorkflowEvent } from "@/lib/db-mappers";

function toNotificationModule(type: string): "patients" | "cases" | "finance" | "pharmacy" | "stock" | "approvals" | "system" {
  switch (type) {
    case "patients":
    case "cases":
    case "finance":
    case "pharmacy":
    case "stock":
    case "approvals":
      return type;
    default:
      return "system";
  }
}

export type EscalateInput = {
  type: string; // finance, pharmacy, patient, system
  action: string;
  entityId?: string;
  entityType?: string;
  reason: string;
  payload?: any;
  user: AuthSession;
  escalatedTo?: string; // default "ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ…"
};

export async function escalateToManager(input: EscalateInput) {
  const escalatedTo = input.escalatedTo || "ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ…";

  // 1. Create Workflow Event
  const workflowEvent = await prisma.workflowEvent.create({
    data: {
      type: input.type,
      action: input.action,
      status: "pending",
      entityId: input.entityId,
      entityType: input.entityType,
      triggeredById: input.user.id,
      escalatedTo: escalatedTo,
      reason: input.reason,
      payload: input.payload ? JSON.stringify(input.payload) : null,
    },
    include: {
      triggeredBy: { select: { name: true } }
    }
  });

  // 2. Audit Log
  await createAuditLog({
    action: "UPDATE", // or EXCEPTION
    module: toNotificationModule(input.type),
    entityId: input.entityId || workflowEvent.id.toString(),
    entityName: input.action,
    actor: { id: input.user.id, name: input.user.name, role: input.user.role },
    details: `ظ…ط­ط§ظˆظ„ط© طھط¬ط§ظˆط² ط§ظ„طµظ„ط§ط­ظٹط§طھ: ${input.action}. ط§ظ„ط³ط¨ط¨: ${input.reason}. طھظ… ط§ظ„طھطµط¹ظٹط¯ ط¥ظ„ظ‰ ${escalatedTo}`,
    isEmergency: false,
  });

  // 3. Notification to Manager
  try {
    await createRoleNotification(escalatedTo, {
      title: "ط·ظ„ط¨ ظ…ظˆط§ظپظ‚ط© ظ…ط³طھط¹ط¬ظ„",
      message: `ط§ظ„ظ…ظˆط¸ظپ ${input.user.name} ظٹط·ظ„ط¨ ط§ظ„ظ…ظˆط§ظپظ‚ط© ط¹ظ„ظ‰: ${input.action}. ط§ظ„ط³ط¨ط¨: ${input.reason}`,
      type: "warning",
      module: toNotificationModule(input.type),
      priority: "high",
      createdById: input.user.id,
      actionUrl: "/workflow"
    });
  } catch (err) {
    console.error("Failed to notify manager for workflow:", err);
  }

  return mapDbWorkflowEvent(workflowEvent as DbWorkflowEvent);
}

export async function resolveWorkflow(
  workflowId: number, 
  user: AuthSession, 
  status: "approved" | "rejected", 
  resolutionNote?: string
) {
  const event = await prisma.workflowEvent.findUnique({ where: { id: workflowId } });
  
  if (!event || event.status !== "pending") {
    throw new Error("Invalid workflow event or already resolved.");
  }

  // Update
  const updated = await prisma.workflowEvent.update({
    where: { id: workflowId },
    data: {
      status,
      resolvedAt: new Date(),
      resolvedById: user.id,
      resolutionNote,
    },
    include: {
      triggeredBy: { select: { name: true } },
      resolvedBy: { select: { name: true } }
    }
  });

  // Audit
  await createAuditLog({
    action: status === "approved" ? "APPROVE" : "REJECT",
    module: "workflow",
    entityId: workflowId.toString(),
    entityName: event.action,
    actor: { id: user.id, name: user.name, role: user.role },
    details: `طھظ… ${status === 'approved' ? 'ظ‚ط¨ظˆظ„' : 'ط±ظپط¶'} ط·ظ„ط¨ ${event.action} ط¨ظˆط§ط³ط·ط© ${user.name}. ظ…ظ„ط§ط­ط¸ط§طھ: ${resolutionNote || 'ظ„ط§ ظٹظˆط¬ط¯'}`,
    isEmergency: false,
  });

  // Notify original user
  if (event.triggeredById) {
    try {
      await prisma.notification.create({
        data: {
          title: `طھظ… ${status === 'approved' ? 'ظ‚ط¨ظˆظ„' : 'ط±ظپط¶'} ط·ظ„ط¨ظƒ`,
          message: `ط±ط¯ ط§ظ„ط¥ط¯ط§ط±ط© ط¹ظ„ظ‰ ط·ظ„ط¨ (${event.action}): ${resolutionNote || 'ظ„ط§ ظٹظˆط¬ط¯ ظ…ظ„ط§ط­ط¸ط§طھ'}`,
          type: status === "approved" ? "success" : "danger",
          module: toNotificationModule(event.type),
          priority: "normal",
          userId: event.triggeredById,
          createdById: user.id,
        }
      });
    } catch (err) {
      console.error("Failed to notify employee:", err);
    }
  }

  return mapDbWorkflowEvent(updated as DbWorkflowEvent);
}

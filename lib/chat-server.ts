import { prisma } from "@/lib/prisma";
import { AuthSession } from "@/types/auth";
import { createRoleNotification } from "@/lib/services/notifications";

export async function getUserConversations(userId: number) {
  const participations = await prisma.conversationParticipant.findMany({
    where: { userId },
    include: {
      conversation: {
        include: {
          participants: { include: { user: { select: { id: true, name: true, role: true } } } },
          case: { select: { caseNumber: true, patient: { select: { name: true } } } },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1
          }
        }
      }
    },
    orderBy: { conversation: { updatedAt: "desc" } }
  });

  return participations.map(p => {
    const c = p.conversation;
    // Determine a dynamic name
    let displayName = c.name;
    if (c.type === "case" && c.case) {
      displayName = `حالة ${c.case.caseNumber} - ${c.case.patient?.name}`;
    } else if (c.type === "direct") {
      const otherUser = c.participants.find(pt => pt.userId !== userId)?.user;
      displayName = otherUser?.name || "مستخدم غير معروف";
    }

    return {
      id: c.id,
      type: c.type,
      name: displayName,
      caseId: c.caseId,
      lastMessage: c.messages[0]?.message || "",
      lastMessageAt: c.messages[0]?.createdAt || c.createdAt,
      unreadCount: 0, // In a real app, calculate based on lastReadAt vs message createdAt
      participants: c.participants.map(pt => pt.user)
    };
  });
}

export async function createConversation(type: string, userIds: number[], creatorId: number, caseId?: number, name?: string) {
  // if case, ensure uniqueness
  if (type === "case" && caseId) {
    const existing = await prisma.conversation.findFirst({ where: { caseId, type: "case" } });
    if (existing) return existing;
  }

  const conv = await prisma.conversation.create({
    data: {
      type,
      name,
      caseId,
      createdBy: creatorId,
      participants: {
        create: userIds.map(id => ({ userId: id }))
      }
    }
  });

  return conv;
}

export async function getMessages(conversationId: number, userId: number, limit = 50, cursor?: number) {
  // verify access
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } }
  });

  if (!participant) throw new Error("Unauthorized access to conversation");

  const query: any = {
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { sender: { select: { id: true, name: true, role: true } } }
  };

  if (cursor) {
    query.cursor = { id: cursor };
    query.skip = 1;
  }

  const messages = await prisma.message.findMany(query);
  
  // update last read
  await prisma.conversationParticipant.update({
    where: { id: participant.id },
    data: { lastReadAt: new Date() }
  });

  return messages.reverse();
}

export async function sendMessage(conversationId: number, senderId: number, content: string, type = "text", attachmentId?: number, fileUrl?: string) {
  // verify access
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId: senderId } }
  });

  if (!participant) throw new Error("Unauthorized to send to this conversation");

  const message = await prisma.message.create({
    data: {
      conversationId,
      senderId,
      message: content,
      type,
      attachmentId,
      fileUrl
    },
    include: { sender: { select: { id: true, name: true, role: true } } }
  });

  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() }
  });

  // Notifications logic for others
  const others = await prisma.conversationParticipant.findMany({
    where: { conversationId, userId: { not: senderId } }
  });

  for (const p of others) {
    await prisma.notification.create({
      data: {
        userId: p.userId,
        title: "رسالة جديدة",
        message: content.substring(0, 50) + (content.length > 50 ? "..." : ""),
        type: "info",
        module: "system",
        priority: "normal",
        createdById: senderId,
        actionUrl: `/chat`
      }
    }).catch(() => null);
  }

  return message;
}

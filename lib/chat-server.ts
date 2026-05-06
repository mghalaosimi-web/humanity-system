import { publishChatEvent } from "@/lib/chat-events";
import { canUserPerform } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { AppUser, EmployeePermissionRecord } from "@/types/auth";

class ChatAccessError extends Error {
  status: number;

  constructor(message: string, status = 403) {
    super(message);
    this.name = "ChatAccessError";
    this.status = status;
  }
}

function normalizeParticipantIds(userIds: number[], creatorId: number) {
  return Array.from(new Set([creatorId, ...userIds])).filter((id) => Number.isInteger(id) && id > 0);
}

function isOperationalUser(user: {
  accountStatus: string;
  phoneVerified: boolean;
  firstLoginCompleted: boolean;
  mustChangePassword: boolean;
}) {
  return (
    user.accountStatus === "ظ†ط´ط·" &&
    user.phoneVerified &&
    user.firstLoginCompleted &&
    !user.mustChangePassword
  );
}

async function getCaseConversationParticipantIds(caseId: number, creatorId: number) {
  const caseRecord = await prisma.case.findUnique({
    where: { id: caseId },
    select: {
      id: true,
      branch: true,
    },
  });

  if (!caseRecord) {
    throw new ChatAccessError("الحالة المطلوبة غير موجودة.", 404);
  }

  const users = await prisma.user.findMany({
    where: {
      OR: [
        { branch: caseRecord.branch },
        { role: { in: ["ظ…ط§ظ„ظƒ ط§ظ„ظ†ط¸ط§ظ…", "ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ…", "ظ†ط§ط¦ط¨ ط§ظ„ظ…ط¯ظٹط±"] } },
      ],
    },
    select: {
      id: true,
      role: true,
      accountStatus: true,
      phoneVerified: true,
      firstLoginCompleted: true,
      mustChangePassword: true,
      permissions: {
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

  const participants = users
    .filter((user) => isOperationalUser(user))
    .filter((user) =>
      canUserPerform(
        user as unknown as Pick<AppUser, "role"> & { permissions?: EmployeePermissionRecord[] },
        "cases",
        "read",
      ),
    )
    .map((user) => user.id);

  return normalizeParticipantIds(participants, creatorId);
}

async function getConversationParticipants(conversationId: number) {
  const participants = await prisma.conversationParticipant.findMany({
    where: { conversationId },
    select: { userId: true },
  });

  return participants.map((item) => item.userId);
}

export async function getAvailableChatUsers(userId: number) {
  const users = await prisma.user.findMany({
    where: { id: { not: userId } },
    select: {
      id: true,
      name: true,
      role: true,
      branch: true,
      department: true,
      accountStatus: true,
      phoneVerified: true,
      firstLoginCompleted: true,
      mustChangePassword: true,
    },
    orderBy: [{ branch: "asc" }, { name: "asc" }],
  });

  return users
    .filter((user) => isOperationalUser(user))
    .map((user) => ({
      id: user.id,
      name: user.name,
      role: user.role,
      branch: user.branch,
      department: user.department,
    }));
}

export async function getUserConversations(userId: number, options?: { caseId?: number }) {
  const participations = await prisma.conversationParticipant.findMany({
    where: {
      userId,
      conversation: options?.caseId
        ? {
            caseId: options.caseId,
          }
        : undefined,
    },
    include: {
      conversation: {
        include: {
          participants: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  role: true,
                },
              },
            },
          },
          case: {
            select: {
              id: true,
              caseNumber: true,
              name: true,
            },
          },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              id: true,
              message: true,
              createdAt: true,
              senderId: true,
              type: true,
              fileUrl: true,
              attachmentId: true,
              isRead: true,
            },
          },
        },
      },
    },
    orderBy: { conversation: { updatedAt: "desc" } },
  });

  const unreadEntries = await Promise.all(
    participations.map(async (participation) => {
      const unreadCount = await prisma.message.count({
        where: {
          conversationId: participation.conversationId,
          senderId: { not: userId },
          createdAt: { gt: participation.lastReadAt },
        },
      });

      return [participation.conversationId, unreadCount] as const;
    }),
  );

  const unreadMap = new Map(unreadEntries);

  return participations.map((participation) => {
    const conversation = participation.conversation;
    let displayName = conversation.name;

    if (conversation.type === "case" && conversation.case) {
      displayName = `ط­ط§ظ„ط© ${conversation.case.caseNumber} - ${conversation.case.name}`;
    } else if (conversation.type === "direct") {
      const otherUser = conversation.participants.find((item) => item.userId !== userId)?.user;
      displayName = otherUser?.name || "مستخدم";
    }

    return {
      id: conversation.id,
      type: conversation.type,
      name: displayName,
      caseId: conversation.caseId,
      lastMessage: conversation.messages[0]?.message || "",
      lastMessageAt: conversation.messages[0]?.createdAt || conversation.createdAt,
      unreadCount: unreadMap.get(conversation.id) ?? 0,
      participants: conversation.participants.map((item) => item.user),
    };
  });
}

export async function createConversation(
  type: string,
  userIds: number[],
  creatorId: number,
  caseId?: number,
  name?: string,
) {
  let participantIds = normalizeParticipantIds(userIds, creatorId);

  if (!["direct", "group", "case"].includes(type)) {
    throw new ChatAccessError("نوع المحادثة غير صالح.", 400);
  }

  if (type === "case") {
    if (!caseId) {
      throw new ChatAccessError("رقم الحالة مطلوب لمحادثة الحالة.", 400);
    }

    const existingCaseConversation = await prisma.conversation.findFirst({
      where: { caseId, type: "case" },
    });

    if (existingCaseConversation) {
      return existingCaseConversation;
    }

    if (participantIds.length <= 1) {
      participantIds = await getCaseConversationParticipantIds(caseId, creatorId);
    }
  }

  if (participantIds.length === 0) {
    throw new ChatAccessError("يجب اختيار مشارك واحد على الأقل.", 400);
  }

  if (type === "direct" && participantIds.length !== 2) {
    throw new ChatAccessError("المحادثة المباشرة تتطلب مستخدمين فقط.", 400);
  }

  const existingUsers = await prisma.user.findMany({
    where: { id: { in: participantIds } },
    select: { id: true },
  });

  if (existingUsers.length !== participantIds.length) {
    throw new ChatAccessError("بعض المشاركين غير موجودين.", 400);
  }

  if (type === "direct") {
    const existingDirectConversation = await prisma.conversation.findFirst({
      where: {
        type: "direct",
        participants: {
          every: { userId: { in: participantIds } },
        },
      },
      include: {
        participants: {
          select: { userId: true },
        },
      },
    });

    if (
      existingDirectConversation &&
      existingDirectConversation.participants.length === participantIds.length
    ) {
      return existingDirectConversation;
    }
  }

  const conversation = await prisma.conversation.create({
    data: {
      type,
      name: name?.trim() || null,
      caseId,
      createdBy: creatorId,
      participants: {
        create: participantIds.map((id) => ({ userId: id })),
      },
    },
  });

  publishChatEvent({
    type: "conversation",
    conversationId: conversation.id,
    caseId: conversation.caseId,
    audienceUserIds: participantIds,
  });

  return conversation;
}

export async function getMessages(conversationId: number, userId: number, limit = 30, cursor?: number) {
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });

  if (!participant) {
    throw new ChatAccessError("غير مصرح بالوصول إلى هذه المحادثة.");
  }

  const messages = await prisma.message.findMany({
    where: { conversationId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: Math.min(Math.max(limit, 1), 50) + 1,
    cursor: cursor ? { id: cursor } : undefined,
    skip: cursor ? 1 : 0,
    include: {
      sender: {
        select: {
          id: true,
          name: true,
          role: true,
        },
      },
    },
  });

  const hasMore = messages.length > Math.min(Math.max(limit, 1), 50);
  const slicedMessages = hasMore ? messages.slice(0, -1) : messages;
  const attachmentIds = slicedMessages
    .map((message) => message.attachmentId)
    .filter((attachmentId): attachmentId is number => typeof attachmentId === "number");

  const attachments = attachmentIds.length
    ? await prisma.attachment.findMany({
        where: { id: { in: attachmentIds } },
        select: {
          id: true,
          originalName: true,
          fileUrl: true,
          mimeType: true,
          fileKind: true,
          fileName: true,
        },
      })
    : [];

  const attachmentMap = new Map(attachments.map((attachment) => [attachment.id, attachment]));

  await prisma.message.updateMany({
    where: {
      conversationId,
      senderId: { not: userId },
      isRead: false,
    },
    data: { isRead: true },
  });

  await prisma.conversationParticipant.update({
    where: { id: participant.id },
    data: { lastReadAt: new Date() },
  });

  return {
    data: slicedMessages.reverse().map((message) => ({
      ...message,
      attachment: message.attachmentId ? attachmentMap.get(message.attachmentId) ?? null : null,
    })),
    nextCursor: hasMore ? slicedMessages[slicedMessages.length - 1]?.id ?? null : null,
  };
}

export async function sendMessage(
  conversationId: number,
  senderId: number,
  content: string,
  type = "text",
  attachmentId?: number,
) {
  const participant = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId, userId: senderId } },
  });

  if (!participant) {
    throw new ChatAccessError("غير مصرح بإرسال رسالة إلى هذه المحادثة.");
  }

  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      caseId: true,
    },
  });

  if (!conversation) {
    throw new ChatAccessError("المحادثة غير موجودة.", 404);
  }

  const trimmedContent = content.trim();
  if (!trimmedContent && !attachmentId) {
    throw new ChatAccessError("نص الرسالة أو المرفق مطلوب.", 400);
  }

  let verifiedAttachment:
    | {
        id: number;
        fileUrl: string | null;
        content: string;
        mimeType: string;
        originalName: string | null;
      }
    | null = null;

  if (attachmentId) {
    verifiedAttachment = await prisma.attachment.findFirst({
      where: {
        id: attachmentId,
        uploadedById: senderId,
      },
      select: {
        id: true,
        fileUrl: true,
        content: true,
        mimeType: true,
        originalName: true,
      },
    });

    if (!verifiedAttachment) {
      throw new ChatAccessError("المرفق غير صالح أو غير مسموح باستخدامه.", 400);
    }
  }

  const messageType =
    type === "image" || type === "file"
      ? type
      : verifiedAttachment?.mimeType.startsWith("image/")
        ? "image"
        : attachmentId
          ? "file"
          : "text";

  const message = await prisma.message.create({
    data: {
      conversationId,
      senderId,
      message: trimmedContent || verifiedAttachment?.originalName || "مرفق",
      type: messageType,
      attachmentId,
      fileUrl: verifiedAttachment?.fileUrl || verifiedAttachment?.content || null,
      isRead: false,
    },
    include: {
      sender: {
        select: {
          id: true,
          name: true,
          role: true,
        },
      },
    },
  });

  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  });

  const participantIds = await getConversationParticipants(conversationId);

  await Promise.all(
    participantIds
      .filter((userId) => userId !== senderId)
      .map((userId) =>
        prisma.notification.create({
          data: {
            userId,
            title: "رسالة جديدة",
            message:
              (trimmedContent || verifiedAttachment?.originalName || "تم إرسال مرفق").substring(0, 90) +
              ((trimmedContent || "").length > 90 ? "..." : ""),
            type: "info",
            module: "system",
            priority: "normal",
            createdById: senderId,
            actionUrl: conversation.caseId ? `/cases/${conversation.caseId}` : "/chat",
            relatedType: "conversation",
            relatedId: conversationId.toString(),
          },
        }).catch(() => null),
      ),
  );

  publishChatEvent({
    type: "message",
    conversationId,
    caseId: conversation.caseId,
    audienceUserIds: participantIds,
  });

  if (conversation.caseId) {
    try {
      await prisma.timeline.create({
        data: {
          caseId: conversation.caseId,
          action: "رسالة دردشة",
          description: (trimmedContent || verifiedAttachment?.originalName || "تم إرسال مرفق").substring(0, 100),
          createdById: senderId
        }
      });
    } catch (e) {
      console.error("Failed to write to timeline", e);
    }
  }

  return {
    ...message,
    attachment: verifiedAttachment
      ? {
          id: verifiedAttachment.id,
          fileUrl: verifiedAttachment.fileUrl || verifiedAttachment.content,
          mimeType: verifiedAttachment.mimeType,
          originalName: verifiedAttachment.originalName,
        }
      : null,
  };
}

export function getChatErrorStatus(error: unknown) {
  return error instanceof ChatAccessError ? error.status : 500;
}

export function getChatErrorMessage(error: unknown, fallback: string) {
  return error instanceof ChatAccessError ? error.message : fallback;
}

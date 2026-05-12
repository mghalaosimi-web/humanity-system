import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";

type StoredInviteRecord = {
  userId: number;
  tokenHash: string;
  type: "invite" | "reset";
  expiresAt: string;
  createdAt: string;
  createdById?: number | null;
  usedAt?: string | null;
};

export type ActiveInviteSummary = {
  userId: number;
  type: "invite" | "reset";
  expiresAt: string;
  createdAt: string;
  createdById?: number | null;
};

const INVITES_KEY = "userInvites";

function safeParse(value: string | null | undefined) {
  if (!value?.trim()) return {};
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function createToken() {
  return crypto.randomBytes(24).toString("hex");
}

async function readSettings() {
  const existing = await prisma.systemSettings.findUnique({ where: { id: 1 } });
  if (existing) {
    return existing;
  }
  return prisma.systemSettings.create({
    data: {
      id: 1,
      enabledModules: JSON.stringify({}),
      generalSettings: JSON.stringify({}),
    },
  });
}

async function readInviteStore() {
  const settings = await readSettings();
  const generalSettings = safeParse(settings.generalSettings);
  const rawStore = generalSettings[INVITES_KEY];
  const store =
    rawStore && typeof rawStore === "object" ? (rawStore as Record<string, StoredInviteRecord>) : {};
  return { settings, generalSettings, store };
}

async function writeInviteStore(
  generalSettings: Record<string, unknown>,
  store: Record<string, StoredInviteRecord>,
) {
  generalSettings[INVITES_KEY] = store;
  await prisma.systemSettings.update({
    where: { id: 1 },
    data: {
      generalSettings: JSON.stringify(generalSettings),
    },
  });
}

export async function createUserInvite(params: {
  userId: number;
  type: "invite" | "reset";
  expiresInDays?: number;
  createdById?: number | null;
}) {
  const { generalSettings, store } = await readInviteStore();
  const token = createToken();
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (params.expiresInDays ?? 7) * 24 * 60 * 60 * 1000);

  store[String(params.userId)] = {
    userId: params.userId,
    tokenHash,
    type: params.type,
    expiresAt: expiresAt.toISOString(),
    createdAt: now.toISOString(),
    createdById: params.createdById ?? null,
    usedAt: null,
  };

  await writeInviteStore(generalSettings, store);

  return {
    token,
    expiresAt: expiresAt.toISOString(),
    inviteLink: `/accept-invite?token=${encodeURIComponent(token)}`,
  };
}

export async function resolveInviteToken(token: string) {
  const { store } = await readInviteStore();
  const tokenHash = hashToken(token);
  const record = Object.values(store).find(
    (item) => item.tokenHash === tokenHash && !item.usedAt && new Date(item.expiresAt).getTime() > Date.now(),
  );
  return record ?? null;
}

export async function markInviteUsed(userId: number) {
  const { generalSettings, store } = await readInviteStore();
  const current = store[String(userId)];
  if (!current) return;
  store[String(userId)] = {
    ...current,
    usedAt: new Date().toISOString(),
  };
  await writeInviteStore(generalSettings, store);
}

export async function clearInvite(userId: number) {
  const { generalSettings, store } = await readInviteStore();
  delete store[String(userId)];
  await writeInviteStore(generalSettings, store);
}

function isInviteActive(record: StoredInviteRecord | undefined | null) {
  if (!record || record.usedAt) return false;
  return new Date(record.expiresAt).getTime() > Date.now();
}

export async function getActiveInviteSummary(userId: number): Promise<ActiveInviteSummary | null> {
  const { store } = await readInviteStore();
  const record = store[String(userId)];
  if (!isInviteActive(record)) {
    return null;
  }

  return {
    userId: record.userId,
    type: record.type,
    expiresAt: record.expiresAt,
    createdAt: record.createdAt,
    createdById: record.createdById ?? null,
  };
}

export async function countActiveInvites() {
  const { store } = await readInviteStore();
  return Object.values(store).filter((record) => isInviteActive(record)).length;
}

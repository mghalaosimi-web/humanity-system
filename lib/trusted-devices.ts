import { createHash, randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const DEVICE_COOKIE_NAME = "humanity-system.device";

const DEVICE_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};

type DeviceSnapshot = {
  deviceId: string;
  deviceName: string;
  browser: string;
  os: string;
  ipAddress: string | null;
  userAgent: string;
};

type SyncDeviceInput = {
  userId: number;
  request: NextRequest;
  explicitDeviceId?: string | null;
  passkeyBound?: boolean;
  trusted?: boolean;
};

function isKnownPrismaError(error: unknown): error is { code?: string; message?: string } {
  return typeof error === "object" && error !== null;
}

function extractIpAddress(request: NextRequest) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || null;
  }

  return request.headers.get("x-real-ip");
}

function parseBrowser(userAgent: string) {
  if (!userAgent) return "غير معروف";
  if (userAgent.includes("Edg/")) return "Microsoft Edge";
  if (userAgent.includes("OPR/") || userAgent.includes("Opera")) return "Opera";
  if (userAgent.includes("Firefox/")) return "Firefox";
  if (userAgent.includes("Chrome/")) return "Chrome";
  if (userAgent.includes("Safari/") && !userAgent.includes("Chrome/")) return "Safari";
  return "متصفح غير معروف";
}

function parseOs(userAgent: string) {
  if (!userAgent) return "نظام غير معروف";
  if (userAgent.includes("Windows")) return "Windows";
  if (userAgent.includes("Android")) return "Android";
  if (userAgent.includes("iPhone") || userAgent.includes("iPad") || userAgent.includes("iOS")) return "iOS";
  if (userAgent.includes("Mac OS X") || userAgent.includes("Macintosh")) return "macOS";
  if (userAgent.includes("Linux")) return "Linux";
  return "نظام غير معروف";
}

function parseDeviceLabel(userAgent: string, os: string, browser: string) {
  const mobile = /Android|iPhone|iPad|Mobile/i.test(userAgent);
  return mobile ? `هاتف ${os} - ${browser}` : `جهاز ${os} - ${browser}`;
}

function fingerprintRequest(request: NextRequest) {
  const userAgent = request.headers.get("user-agent") || "";
  const acceptLanguage = request.headers.get("accept-language") || "";
  const secChUa = request.headers.get("sec-ch-ua") || "";
  const secChUaPlatform = request.headers.get("sec-ch-ua-platform") || "";
  const ipAddress = extractIpAddress(request) || "";
  return createHash("sha256")
    .update([userAgent, acceptLanguage, secChUa, secChUaPlatform, ipAddress].join("|"))
    .digest("hex");
}

export function resolveDeviceFromRequest(
  request: NextRequest,
  explicitDeviceId?: string | null,
): DeviceSnapshot {
  const userAgent = request.headers.get("user-agent") || "";
  const browser = parseBrowser(userAgent);
  const os = parseOs(userAgent);
  const cookieDeviceId = request.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim() || null;
  const fallbackFingerprint = fingerprintRequest(request);
  const deviceId =
    explicitDeviceId?.trim() ||
    cookieDeviceId ||
    `${randomUUID()}-${fallbackFingerprint.slice(0, 12)}`;

  return {
    deviceId,
    deviceName: parseDeviceLabel(userAgent, os, browser),
    browser,
    os,
    ipAddress: extractIpAddress(request),
    userAgent,
  };
}

export function applyDeviceCookie(response: NextResponse, deviceId: string) {
  response.cookies.set(DEVICE_COOKIE_NAME, deviceId, DEVICE_COOKIE_OPTIONS);
}

export function getDeviceIdFromRequest(request: NextRequest) {
  return request.cookies.get(DEVICE_COOKIE_NAME)?.value?.trim() || null;
}

export async function syncTrustedDevice(input: SyncDeviceInput) {
  const snapshot = resolveDeviceFromRequest(input.request, input.explicitDeviceId);
  const trustedDevice = await prisma.trustedDevice.upsert({
    where: {
      userId_deviceId: {
        userId: input.userId,
        deviceId: snapshot.deviceId,
      },
    },
    create: {
      userId: input.userId,
      deviceId: snapshot.deviceId,
      deviceName: snapshot.deviceName,
      browser: snapshot.browser,
      os: snapshot.os,
      ipAddress: snapshot.ipAddress,
      trusted: input.trusted ?? false,
      passkeyBound: input.passkeyBound ?? false,
      lastSeenAt: new Date(),
      revokedAt: null,
    },
    update: {
      deviceName: snapshot.deviceName,
      browser: snapshot.browser,
      os: snapshot.os,
      ipAddress: snapshot.ipAddress,
      lastSeenAt: new Date(),
      revokedAt: null,
      ...(typeof input.trusted === "boolean" ? { trusted: input.trusted } : {}),
      ...(input.passkeyBound ? { passkeyBound: true } : {}),
    },
  });

  return { trustedDevice, snapshot };
}

export function isTrustedDeviceInfrastructureError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const code = isKnownPrismaError(error) ? error.code : undefined;

  return (
    code === "P2021" ||
    code === "P2022" ||
    message.includes("TrustedDevice") ||
    message.includes("deviceId") ||
    message.includes("The table") ||
    message.includes("does not exist")
  );
}

export async function syncTrustedDeviceSafely(input: SyncDeviceInput) {
  try {
    return await syncTrustedDevice(input);
  } catch (error) {
    if (isTrustedDeviceInfrastructureError(error)) {
      console.warn("[trusted-devices] skipped device sync because schema is not initialized yet.");
      return null;
    }

    throw error;
  }
}

import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/guards";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import type { AuthSession } from "@/types/auth";
import { Prisma } from "@prisma/client";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
  const user = await getAuthenticatedUser(request);
  if (user instanceof Response) return user;
  const typedUser = user as AuthSession;
  const hostHeader = request.headers.get("host") ?? undefined;
  const host = hostHeader ? hostHeader.split(":")[0] : undefined;
  const rpID = process.env.WEBAUTHN_RPID ?? host ?? "localhost";
  const options = await generateRegistrationOptions({
    rpName: "M.GH.AL ERP",
    rpID,
    userID: new TextEncoder().encode(String(typedUser.id)),
    userName: typedUser.username ?? typedUser.name ?? String(typedUser.id),
    timeout: 120000,
    attestationType: "none",
    authenticatorSelection: { userVerification: "preferred" },
  });
  await prisma.webAuthnChallenge.create({
    data: {
      challenge: options.challenge,
      purpose: "registration",
      userId: typedUser.id,
      payload: options as unknown as Prisma.InputJsonValue,
      expiresAt: new Date(Date.now() + 2 * 60 * 1000),
    },
  });
  return jsonUtf8(options);
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

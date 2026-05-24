// Intended destination: app/api/webauthn/register/finish/route.ts
// Copy this file to the destination when running locally/CI.

import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/guards";
import { verifyRegistrationResponse } from "@simplewebauthn/server";
import { base64UrlEncode } from "@/lib/webauthn";
import { createAuditLog } from "@/lib/audit-server";
import { syncTrustedDeviceSafely } from "@/lib/trusted-devices";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
  const user = await getAuthenticatedUser(request);
  if (user instanceof Response) return user;
  const body = await request.json();
  const challengeRow = await prisma.webAuthnChallenge.findFirst({
    where: { userId: (user as any).id, purpose: "registration", expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!challengeRow) return jsonUtf8({ error: "No valid challenge" }, { status: 400 });
  const expectedChallenge = challengeRow.challenge;
  const expectedOrigin = process.env.WEBAUTHN_ORIGIN || request.headers.get("origin") || "http://localhost:3000";
  const expectedRPID = process.env.WEBAUTHN_RPID || (request.headers.get("host") || "localhost").split(":")[0];
  const verification = await verifyRegistrationResponse({
    response: body,
    expectedChallenge,
    expectedOrigin,
    expectedRPID,
    requireUserVerification: false,
  });
  if (!verification.verified) {
    await prisma.webAuthnChallenge.deleteMany({ where: { id: challengeRow.id } });
    return jsonUtf8({ error: "Verification failed" }, { status: 400 });
  }
  const regInfo = verification.registrationInfo;
  const credentialId = regInfo.credential.id;
  const publicKey = base64UrlEncode(regInfo.credential.publicKey);
  const signCount = typeof regInfo.credential.counter === "number" ? regInfo.credential.counter : 0;
  await prisma.webAuthnCredential.create({
    data: {
      userId: (user as any).id,
      credentialId,
      publicKey,
      transports: body?.transports ? JSON.stringify(body.transports) : null,
      attestationType: regInfo?.fmt ?? null,
      signCount,
      name: (body?.name as string) || null,
      deviceMeta: request.headers.get("user-agent") || null,
      revoked: false,
    },
  });
  await syncTrustedDeviceSafely({
    userId: (user as { id: number }).id,
    request,
    passkeyBound: true,
  });
  await prisma.webAuthnChallenge.deleteMany({ where: { id: challengeRow.id } });
  await createAuditLog({ action: "webauthn.register", module: "webauthn", actor: { id: (user as any).id, name: (user as any).name, role: (user as any).role }, details: `Registered passkey ${(body?.name as string) || "(unnamed)"}` });
  return jsonUtf8({ success: true });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

// Intended destination: app/api/webauthn/credentials/[id]/route.ts
// Copy this file to the destination when running locally/CI.

import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedUser } from "@/lib/guards";
import { createAuditLog } from "@/lib/audit-server";

export const runtime = "nodejs";

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
  const params = await context.params;
  const user = await getAuthenticatedUser(request);
  if (user instanceof Response) return user;
  const id = Number(params.id);
  const existing = await prisma.webAuthnCredential.findUnique({ where: { id } });
  if (!existing || existing.userId !== (user as any).id) return jsonUtf8({ error: "Not found" }, { status: 404 });
  await prisma.webAuthnCredential.update({ where: { id }, data: { revoked: true } });
  await createAuditLog({ action: "webauthn.revoke", module: "webauthn", actor: { id: (user as any).id, name: (user as any).name, role: (user as any).role }, details: `Revoked passkey id=${id}` });
  return jsonUtf8({ success: true });
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in DELETE:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

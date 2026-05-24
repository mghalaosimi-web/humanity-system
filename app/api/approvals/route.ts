import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess, getAuthenticatedUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const actor = await getAuthenticatedUser(request);
  if (actor instanceof NextResponse) {
    return actor;
  }
  const isAdminOrOwner = actor.role === "مدير النظام" || actor.role === "مالك النظام";
  const approvals = await prisma.approvalRequest.findMany({
    where: isAdminOrOwner ? undefined : { requesterId: actor.id },
    include: {
      requester: { select: { name: true, role: true } },
      approvedBy: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(approvals);
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
  const actor = await getAuthenticatedUser(request);
  if (actor instanceof NextResponse) {
    return actor;
  }
  const body = await request.json();
  const { actionType, entityType, entityId, payload, amount, notes } = body;
  try {
    const newRequest = await prisma.approvalRequest.create({
      data: {
        requesterId: actor.id,
        actionType,
        entityType,
        entityId,
        payload: typeof payload === "string" ? payload : JSON.stringify(payload),
        amount: Number(amount) || 0,
        status: "بانتظار الاعتماد",
        notes: notes || "",
      },
    });

    // Notify managers and owners
    const managers = await prisma.user.findMany({
      where: { role: { in: ["مدير النظام", "مالك النظام"] } },
      select: { id: true }
    });

    if (managers.length > 0) {
      await prisma.notification.createMany({
        data: managers.map(m => ({
          userId: m.id,
          title: "طلب اعتماد جديد",
          message: `الموظف ${actor.name} يطلب اعتماد ${actionType} بمبلغ ${amount}`,
          type: "approval",
        }))
      });
    }

    return NextResponse.json(newRequest, { status: 201 });
  } catch (error) {
    console.error("Error creating approval request:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء إنشاء طلب الاعتماد" }, { status: 500 });
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

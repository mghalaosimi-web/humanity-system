import { NextRequest, NextResponse } from "next/server";
import { mapDbSupporterContribution, mapSupporterContributionPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { createFinancialTransactionForSupporterContribution } from "@/lib/finance-accounting";
import { createAuditLog } from "@/lib/audit-server";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "prisoners", "read");
  if (actor instanceof NextResponse) return actor;
  const { id } = await context.params;
  const prisonerId = Number(id);
  const contributions = await prisma.supporterContribution.findMany({
    where: { prisonerId },
    orderBy: { createdAt: "desc" },
    include: { supporter: true },
  });
  return NextResponse.json(contributions.map(mapDbSupporterContribution));
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
  const actor = await requireApiAccess(request, "prisoners", "create");
  if (actor instanceof NextResponse) return actor;
  const { id } = await context.params;
  const prisonerId = Number(id);
  const body = await request.json();
  try {
    const created = await prisma.supporterContribution.create({
      data: mapSupporterContributionPayload(body, prisonerId),
      include: { supporter: true, prisoner: true },
    });

    // Create financial transaction
    try {
      await createFinancialTransactionForSupporterContribution(prisma, {
        contributionId: created.id,
        amount: created.amount,
        prisonerName: created.prisoner?.name,
        supporterName: created.supporter?.name,
        actorId: actor?.id,
        notes: created.notes,
      });
    } catch (err) {
      console.error("Failed to create financial transaction for supporter contribution:", err);
    }

    // Create Audit Log
    try {
      await createAuditLog({
        action: "CREATE",
        module: "prisoners",
        entityType: "supporter_contribution",
        entityId: created.id,
        entityName: `مساهمة للنزيل: ${created.prisoner?.name || ""}`,
        actor,
        details: `تم إضافة مساهمة بقيمة ${created.amount} ر.س. للنزيل ${created.prisoner?.name || ""} من الداعم ${created.supporter?.name || ""}.`,
        newValues: {
          id: created.id,
          amount: created.amount,
          prisonerId: created.prisonerId,
          supporterId: created.supporterId,
          notes: created.notes,
        },
      });
    } catch (err) {
      console.error("Failed to create audit log for supporter contribution:", err);
    }

    return NextResponse.json(mapDbSupporterContribution(created), { status: 201 });
  } catch (error) {
    console.error("Error creating supporter contribution:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء إضافة مساهمة الداعم." }, { status: 500 });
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


import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { buildDateRangeFilter, normalizeExpenseCategoryLabel, resolveReportPeriod } from "@/lib/reports";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const reportsActor = await requireApiAccess(request, "reports", "read").catch(() => null);
  if (reportsActor instanceof NextResponse) {
    return reportsActor;
  }
  const patientActor = await requireApiAccess(request, "patients", "read").catch(() => null);
  if (patientActor instanceof NextResponse) {
    return patientActor;
  }
  const range = resolveReportPeriod(new URL(request.url).searchParams);
  try {
    const [categoryExpenses, topServices, totals] = await Promise.all([
      prisma.patientCaseExpense.groupBy({
        by: ["category"],
        where: buildDateRangeFilter("createdAt", range),
        _sum: { total: true },
        _count: { id: true },
      }),
      prisma.caseService.groupBy({
        by: ["serviceId"],
        where: buildDateRangeFilter("createdAt", range),
        _sum: { quantity: true, total: true },
        _count: { id: true },
        orderBy: {
          _sum: {
            quantity: "desc",
          },
        },
        take: 10,
      }),
      prisma.caseService.aggregate({
        where: buildDateRangeFilter("createdAt", range),
        _sum: { total: true },
        _count: { id: true },
      }),
    ]);

    const serviceIds = topServices.map((item) => item.serviceId);
    const services = serviceIds.length
      ? await prisma.service.findMany({
          where: { id: { in: serviceIds } },
          select: {
            id: true,
            name: true,
            category: true,
          },
        })
      : [];

    const serviceMap = new Map(services.map((item) => [item.id, item]));

    return jsonUtf8({
      data: {
        period: range,
        totals: {
          totalServices: totals._count.id || 0,
          totalCost: Number(totals._sum.total || 0),
          averageCost:
            totals._count.id && totals._count.id > 0
              ? Number(totals._sum.total || 0) / totals._count.id
              : 0,
        },
        categories: categoryExpenses.map((row) => ({
          category: normalizeExpenseCategoryLabel(row.category),
          count: row._count.id,
          totalCost: Number(row._sum.total || 0),
          averageCost: row._count.id > 0 ? Number(row._sum.total || 0) / row._count.id : 0,
        })),
        topServices: topServices.map((row) => ({
          serviceId: row.serviceId,
          serviceName: serviceMap.get(row.serviceId)?.name || `Service #${row.serviceId}`,
          category: serviceMap.get(row.serviceId)?.category || "Medical",
          count: row._count.id,
          quantity: Number(row._sum.quantity || 0),
          totalCost: Number(row._sum.total || 0),
        })),
      },
    });
  } catch (error) {
    console.error("Failed to fetch services report:", error);
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "Failed to fetch services report" },
      { status: 500 },
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

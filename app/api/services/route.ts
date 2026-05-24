import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  let actor = await requireApiAccess(request, "hospitalServices", "read");
  if (actor instanceof NextResponse) {
    const pharmacyActor = await requireApiAccess(request, "pharmacy", "read").catch(() => null);
    if (!(pharmacyActor instanceof NextResponse) && pharmacyActor) {
      actor = pharmacyActor;
    } else {
      const casesActor = await requireApiAccess(request, "cases", "read");
      if (casesActor instanceof NextResponse) {
        return actor;
      }
      actor = casesActor;
    }
  }
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");
  const providerType = searchParams.get("providerType");
  try {
    const where: { active: true; category?: string; providerType?: string } = { active: true };
    if (category) where.category = category;
    if (providerType) where.providerType = providerType;

    const services = await prisma.service.findMany({
      where,
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ data: services });
  } catch (error: any) {
    console.error("Error fetching services:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch services" },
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

export async function POST(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "hospitalServices", "create");
  if (actor instanceof NextResponse) return actor;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = String(body.name ?? "").trim();
    const category = String(body.category ?? "").trim();
    const providerType = String(body.providerType ?? "").trim();
    const defaultPrice = Number(body.defaultPrice ?? 0);
    const notes = String(body.notes ?? "").trim() || null;

    if (!name || !category || !providerType) {
      return NextResponse.json(
        { error: "Name, category, and provider type are required" },
        { status: 400 },
      );
    }

    const service = await prisma.service.create({
      data: {
        name,
        category,
        defaultPrice: Number.isFinite(defaultPrice) ? defaultPrice : 0,
        providerType,
        notes,
      },
    });

    return NextResponse.json(
      { data: service, message: "تمت إضافة الخدمة بنجاح" },
      { status: 201 },
    );
  } catch (error: any) {
    console.error("Error creating service:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create service" },
      { status: 500 },
    );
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

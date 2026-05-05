import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  let actor = await requireApiAccess(request, "hospitalServices", "read");
  
  if (actor instanceof NextResponse) {
     const fallbackActor = await requireApiAccess(request, "pharmacy", "read");
     if (!(fallbackActor instanceof NextResponse)) {
        actor = fallbackActor;
     } else {
        const fallbackActor2 = await requireApiAccess(request, "cases", "read");
        if (!(fallbackActor2 instanceof NextResponse)) {
           actor = fallbackActor2;
        } else {
           return actor; // Return unauthorized
        }
     }
  }

  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");
  const providerType = searchParams.get("providerType");

  try {
    const whereClause: any = { active: true };
    if (category) whereClause.category = category;
    if (providerType) whereClause.providerType = providerType;

    const services = await prisma.service.findMany({
      where: whereClause,
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({ data: services });
  } catch (error: any) {
    console.error("Error fetching services:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch services" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "hospitalServices", "create"); // Only admins should add services
  if (actor instanceof NextResponse) return actor;

  try {
    const body = await request.json();
    const { name, category, defaultPrice, providerType } = body;

    if (!name || !category || !providerType) {
      return NextResponse.json({ error: "Name, category, and provider type are required" }, { status: 400 });
    }

    const service = await prisma.service.create({
      data: {
        name,
        category,
        defaultPrice: defaultPrice ? parseFloat(defaultPrice.toString()) : 0,
        providerType,
      },
    });

    return NextResponse.json({ data: service, message: "تم إضافة الخدمة بنجاح" }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating service:", error);
    return NextResponse.json({ error: error.message || "Failed to create service" }, { status: 500 });
  }
}

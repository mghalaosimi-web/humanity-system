import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "cases", "read"); // Using 'cases' permission as per instructions to not break/change current auth
  if (actor instanceof NextResponse) return actor;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") || "";

  try {
    const patients = await prisma.patient.findMany({
      where: {
        OR: [
          { fullName: { contains: q } },
          { phone: { contains: q } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        cases: true,
      }
    });

    return NextResponse.json({ data: patients });
  } catch (error: any) {
    console.error("Error fetching patients:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch patients" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "cases", "create");
  if (actor instanceof NextResponse) return actor;

  try {
    const body = await request.json();
    const { fullName, phone, age, gender, city, companionName, companionPhone, notes } = body;

    if (!fullName) {
      return NextResponse.json({ error: "Full name is required" }, { status: 400 });
    }

    const patient = await prisma.patient.create({
      data: {
        fullName,
        phone,
        age: age ? parseInt(age.toString()) : null,
        gender,
        city,
        companionName,
        companionPhone,
        notes,
        createdById: actor.id,
      },
    });

    // Create an audit log if necessary, or let the client handle it

    return NextResponse.json({ data: patient, message: "تم إضافة المريض بنجاح" }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating patient:", error);
    return NextResponse.json({ error: error.message || "Failed to create patient" }, { status: 500 });
  }
}

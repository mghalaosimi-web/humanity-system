import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "cases", "read");
  if (actor instanceof NextResponse) return actor;

  const { searchParams } = new URL(request.url);
  const patientId = searchParams.get("patientId");

  try {
    const whereClause: any = {};
    if (patientId) whereClause.patientId = parseInt(patientId);

    const patientCases = await prisma.patientCase.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      include: {
        patient: true,
        disease: true,
      }
    });

    return NextResponse.json({ data: patientCases });
  } catch (error: any) {
    console.error("Error fetching patient cases:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch patient cases" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const actor = await requireApiAccess(request, "cases", "create");
  if (actor instanceof NextResponse) return actor;

  try {
    const body = await request.json();
    const { patientId, diseaseId, hospital, doctor, caseType, estimatedCost, sponsor } = body;

    if (!patientId) {
      return NextResponse.json({ error: "Patient ID is required" }, { status: 400 });
    }

    const patientCase = await prisma.patientCase.create({
      data: {
        patientId: parseInt(patientId.toString()),
        diseaseId: diseaseId ? parseInt(diseaseId.toString()) : null,
        hospital,
        doctor,
        caseType,
        estimatedCost: estimatedCost ? parseFloat(estimatedCost.toString()) : 0,
        sponsor,
        status: "جديد",
        createdById: actor.id,
      },
      include: {
        patient: true
      }
    });

    await prisma.timeline.create({
      data: {
        caseId: patientCase.id,
        action: "تم إنشاء الحالة",
        description: `تم إنشاء حالة جديدة للمريض ${patientCase.patient.fullName}`,
        createdById: actor.id,
      }
    });

    return NextResponse.json({ data: patientCase, message: "تم إنشاء الحالة بنجاح" }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating patient case:", error);
    return NextResponse.json({ error: error.message || "Failed to create patient case" }, { status: 500 });
  }
}

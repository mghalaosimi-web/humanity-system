import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { syncPatientCaseFinancials } from "@/lib/patient-case-finance";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function parseNumber(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "cases", "read");
  if (actor instanceof NextResponse) return actor;
  const { searchParams } = new URL(request.url);
  const patientId = searchParams.get("patientId");
  try {
    const where: { patientId?: number } = {};
    if (patientId) {
      where.patientId = Number.parseInt(patientId, 10);
    }

    const patientCases = await prisma.patientCase.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        patient: true,
        disease: true,
      },
    });

    return NextResponse.json({ data: patientCases });
  } catch (error: any) {
    console.error("Error fetching patient cases:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch patient cases" },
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
  const actor = await requireApiAccess(request, "cases", "create");
  if (actor instanceof NextResponse) return actor;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const patientId = Number.parseInt(String(body.patientId ?? ""), 10);
    const hospital = String(body.hospital ?? "").trim() || null;
    const doctor = String(body.doctor ?? "").trim() || null;
    const caseType = String(body.caseType ?? "علاج").trim() || "علاج";
    const status = String(body.status ?? "جديدة").trim() || "جديدة";
    const sponsor = String(body.sponsor ?? "").trim() || null;
    const notes = String(body.notes ?? "").trim();
    const estimatedCost = parseNumber(body.estimatedCost, 0);
    const diseaseIdInput = body.diseaseId ? Number.parseInt(String(body.diseaseId), 10) : null;
    const diseaseName = String(body.disease ?? body.diseaseName ?? "").trim();

    if (!patientId) {
      return NextResponse.json({ error: "Patient ID is required" }, { status: 400 });
    }

    const patient = await prisma.patient.findUnique({
      where: { id: patientId },
      select: { id: true, fullName: true },
    });

    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    let resolvedDiseaseId = diseaseIdInput;
    if (!resolvedDiseaseId && diseaseName) {
      const existingDisease = await prisma.disease.findFirst({
        where: { name: { equals: diseaseName, mode: "insensitive" } },
        select: { id: true },
      });

      if (existingDisease) {
        resolvedDiseaseId = existingDisease.id;
      } else {
        const createdDisease = await prisma.disease.create({
          data: {
            name: diseaseName,
            defaultCost: estimatedCost,
            notes: notes || null,
          },
          select: { id: true },
        });
        resolvedDiseaseId = createdDisease.id;
      }
    }

    const patientCase = await prisma.patientCase.create({
      data: {
        patientId,
        diseaseId: resolvedDiseaseId,
        hospital,
        doctor,
        caseType,
        status,
        estimatedCost,
        sponsor,
        notes,
        createdById: actor.id,
      },
      include: {
        patient: true,
        disease: true,
      },
    });

    await prisma.timeline.create({
      data: {
        caseId: patientCase.id,
        action: "إنشاء حالة طبية",
        description: [
          `تم إنشاء حالة طبية للمريض ${patient.fullName}.`,
          diseaseName ? `المرض: ${diseaseName}.` : null,
          hospital ? `المستشفى: ${hospital}.` : null,
          doctor ? `الطبيب: ${doctor}.` : null,
          notes ? `ملاحظات: ${notes}` : null,
        ]
          .filter(Boolean)
          .join(" "),
        createdById: actor.id,
      },
    });

    await syncPatientCaseFinancials(prisma, patientCase.id);

    return NextResponse.json(
      {
        data: patientCase,
        message: "تم إنشاء الحالة الطبية بنجاح",
      },
      { status: 201 },
    );
  } catch (error: any) {
    console.error("Error creating patient case:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create patient case" },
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

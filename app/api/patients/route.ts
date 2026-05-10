import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { createRoleNotification } from "@/lib/services/notifications";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const actor = await requireApiAccess(request, "patients", "read").catch(() => null);
  if (actor instanceof NextResponse) {
    const fallback = await requireApiAccess(request, "cases", "read");
    if (fallback instanceof NextResponse) return fallback;
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") || "";

  try {
    const patients = await prisma.patient.findMany({
      where: {
        OR: [{ fullName: { contains: q } }, { phone: { contains: q } }],
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        fullName: true,
        phone: true,
        age: true,
        gender: true,
        city: true,
        companionName: true,
        companionPhone: true,
        notes: true,
        createdAt: true,
        cases: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            hospital: true,
            doctor: true,
            caseType: true,
            status: true,
            estimatedCost: true,
            approvedAmount: true,
            spentAmount: true,
            remainingAmount: true,
            disease: {
              select: {
                id: true,
                name: true,
              },
            },
            approvals: {
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                amount: true,
                createdAt: true,
              },
            },
            expenses: {
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                amount: true,
                total: true,
                quantity: true,
                category: true,
                description: true,
                createdAt: true,
              },
            },
            services: {
              orderBy: [{ date: "desc" }, { createdAt: "desc" }],
              take: 5,
              select: {
                id: true,
                quantity: true,
                unitPrice: true,
                discount: true,
                total: true,
                date: true,
                service: {
                  select: {
                    id: true,
                    name: true,
                    category: true,
                    defaultPrice: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const patientIds = patients.map((patient) => patient.id);
    const patientPhotos =
      patientIds.length === 0
        ? []
        : await prisma.attachment.findMany({
            where: {
              entityType: "patient",
              entityId: { in: patientIds },
              category: "patient_photo",
              isDeleted: false,
            },
            select: {
              entityId: true,
              content: true,
              isPrimary: true,
              createdAt: true,
            },
            orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
          });

    const photoMap = new Map<number, string>();
    for (const attachment of patientPhotos) {
      if (!photoMap.has(attachment.entityId)) {
        photoMap.set(attachment.entityId, attachment.content);
      }
    }

    return jsonUtf8({
      data: patients.map((patient) => ({
        ...patient,
        photoUrl: photoMap.get(patient.id) ?? null,
      })),
    });
  } catch (error) {
    console.error("Error fetching patients:", error);
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "Failed to fetch patients" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  let actor = await requireApiAccess(request, "patients", "create").catch(() => null);
  if (actor instanceof NextResponse) {
    actor = await requireApiAccess(request, "cases", "create");
    if (actor instanceof NextResponse) return actor;
  }

  if (!actor || actor instanceof NextResponse) {
    return jsonUtf8({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const fullName = String(body.fullName ?? "").trim();

    if (!fullName) {
      return jsonUtf8({ error: "Full name is required" }, { status: 400 });
    }

    const patient = await prisma.patient.create({
      data: {
        fullName,
        phone: String(body.phone ?? "").trim() || null,
        age: body.age ? Number.parseInt(String(body.age), 10) : null,
        gender: String(body.gender ?? "").trim() || null,
        city: String(body.city ?? "").trim() || null,
        companionName: String(body.companionName ?? "").trim() || null,
        companionPhone: String(body.companionPhone ?? "").trim() || null,
        notes: String(body.notes ?? "").trim() || null,
        createdById: actor.id,
      },
    });

    await createRoleNotification("admin", {
      title: "تسجيل مريض جديد",
      message: `تم تسجيل المريض ${patient.fullName} بنجاح.`,
      type: "patient",
      module: "patients",
      priority: "normal",
      relatedType: "patient",
      relatedId: patient.id.toString(),
      actionUrl: `/patients/${patient.id}`,
      createdById: actor.id,
    });

    return jsonUtf8({ data: patient, message: "تمت إضافة المريض بنجاح" }, { status: 201 });
  } catch (error) {
    console.error("Error creating patient:", error);
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "Failed to create patient" },
      { status: 500 },
    );
  }
}

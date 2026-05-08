import { NextRequest, NextResponse } from "next/server";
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
        OR: [
          { fullName: { contains: q } },
          { phone: { contains: q } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        cases: {
          include: {
            disease: true,
            approvals: {
              select: {
                id: true,
                amount: true,
                createdAt: true,
              },
              orderBy: { createdAt: "desc" },
            },
            expenses: {
              select: {
                id: true,
                amount: true,
                total: true,
                quantity: true,
                category: true,
                createdAt: true,
              },
              orderBy: { createdAt: "desc" },
            },
            services: {
              include: {
                service: {
                  select: {
                    id: true,
                    name: true,
                    category: true,
                    defaultPrice: true,
                  },
                },
              },
              orderBy: [{ date: "desc" }, { createdAt: "desc" }],
              take: 5,
            },
          },
          orderBy: { createdAt: "desc" },
        },
      }
    });

    const patientIds = patients.map((patient) => patient.id);
    const patientPhotos =
      patientIds.length > 0
        ? await prisma.attachment.findMany({
            where: {
              entityType: "patient",
              entityId: { in: patientIds },
              category: "patient_photo",
              isDeleted: false,
            },
            orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
          })
        : [];

    const photoMap = new Map<number, string>();
    for (const attachment of patientPhotos) {
      if (!photoMap.has(attachment.entityId)) {
        photoMap.set(attachment.entityId, attachment.content);
      }
    }

    const normalizedPatients = patients.map((patient) => ({
      ...patient,
      photoUrl: photoMap.get(patient.id) ?? null,
    }));

    return NextResponse.json({ data: normalizedPatients });
  } catch (error: any) {
    console.error("Error fetching patients:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch patients" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let actor = await requireApiAccess(request, "patients", "create").catch(() => null);
  if (actor instanceof NextResponse) {
    actor = await requireApiAccess(request, "cases", "create");
    if (actor instanceof NextResponse) return actor;
  }
  if (!actor || actor instanceof NextResponse) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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

    await createRoleNotification("admin", {
      title: "تسجيل مريض جديد",
      message: `تم تسجيل المريض ${patient.fullName} بنجاح.`,
      type: "patient",
      module: "patients",
      priority: "normal",
      relatedType: "patient",
      relatedId: patient.id.toString(),
      actionUrl: `/patients/${patient.id}`,
      createdById: actor.id
    });

    return NextResponse.json({ data: patient, message: "تم إضافة المريض بنجاح" }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating patient:", error);
    return NextResponse.json({ error: error.message || "Failed to create patient" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { createRoleNotification } from "@/lib/services/notifications";

export const runtime = "nodejs";

const DEFAULT_PATIENTS_LIMIT = 50;
const MAX_PATIENTS_LIMIT = 100;

function containsInsensitive(value: string) {
  return {
    contains: value,
    mode: "insensitive" as const,
  };
}

function normalizePrismaPatientError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (
    message.includes("Timed out fetching a new connection from the connection pool") ||
    message.includes("prisma.patient.findMany")
  ) {
    return "تعذر تحميل المرضى بسبب ضغط الاتصال بقاعدة البيانات. يرجى المحاولة بعد لحظات.";
  }

  return "تعذر تحميل بيانات المرضى حاليًا.";
}

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "patients", "read").catch(() => null);
  if (actor instanceof NextResponse) {
    const fallback = await requireApiAccess(request, "cases", "read");
    if (fallback instanceof NextResponse) return fallback;
  }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  const phone = searchParams.get("phone")?.trim() || "";
  const city = searchParams.get("city")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const hospital = searchParams.get("hospital")?.trim() || "";
  const withoutCaseOnly = searchParams.get("withoutCaseOnly") === "true";
  const pageParam = Number.parseInt(searchParams.get("page") || "", 10);
  const takeParam = Number.parseInt(searchParams.get("take") || "", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const take =
    Number.isFinite(takeParam) && takeParam > 0
      ? Math.min(takeParam, MAX_PATIENTS_LIMIT)
      : DEFAULT_PATIENTS_LIMIT;
  const skip = (page - 1) * take;
  const numericSearch = Number(q);
  const filters: Array<Record<string, unknown>> = [];
  if (q) {
    filters.push({
      OR: [
        { fullName: containsInsensitive(q) },
        { phone: containsInsensitive(q) },
        { companionName: containsInsensitive(q) },
        { companionPhone: containsInsensitive(q) },
        { city: containsInsensitive(q) },
        {
          cases: {
            some: {
              OR: [
                { caseType: containsInsensitive(q) },
                { hospital: containsInsensitive(q) },
                { doctor: containsInsensitive(q) },
                { disease: { name: containsInsensitive(q) } },
                ...(Number.isFinite(numericSearch) ? [{ id: numericSearch }] : []),
              ],
            },
          },
        },
      ],
    });
  }
  if (phone) {
    filters.push({
      OR: [
        { phone: containsInsensitive(phone) },
        { companionPhone: containsInsensitive(phone) },
      ],
    });
  }
  if (city) {
    filters.push({ city: containsInsensitive(city) });
  }
  if (withoutCaseOnly) {
    filters.push({ cases: { none: {} } });
  } else if (status || hospital) {
    filters.push({
      cases: {
        some: {
          ...(status ? { status } : {}),
          ...(hospital ? { hospital: containsInsensitive(hospital) } : {}),
        },
      },
    });
  }
  const where = filters.length > 0 ? { AND: filters } : {};
  try {
    const [patients, total] = await Promise.all([
      prisma.patient.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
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
            take: 1,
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
              services: {
                orderBy: [{ date: "desc" }, { createdAt: "desc" }],
                take: 1,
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
      }),
      prisma.patient.count({ where }),
    ]);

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
      meta: {
        page,
        limit: take,
        total,
        totalPages: Math.max(1, Math.ceil(total / take)),
        count: patients.length,
      },
    });
  } catch (error) {
    console.error("Error fetching patients:", error);
    return jsonUtf8({ error: normalizePrismaPatientError(error) }, { status: 500 });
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
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireApiAccess, requireAuth } from "@/lib/guards";
import { canUserPerform, isSystemManager } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { ReferenceOptionType } from "@/types/reference-option";

export const runtime = "nodejs";

const defaultCaseTypes = ["علاج", "عملية", "طارئة", "متابعة", "تحويل"];

function parseType(value: string | null): ReferenceOptionType | null {
  if (
    value === "hospital" ||
    value === "doctor" ||
    value === "disease" ||
    value === "sponsor" ||
    value === "caseType" ||
    value === "service"
  ) {
    return value;
  }

  return null;
}

function canManageGeneralReferences(user: Awaited<ReturnType<typeof requireAuth>>) {
  if (!user || user instanceof NextResponse) {
    return false;
  }

  return (
    canUserPerform(user, "settings", "create") ||
    canUserPerform(user, "settings", "update") ||
    isSystemManager(user.role)
  );
}

async function requireReferenceRead(request: NextRequest, type: ReferenceOptionType) {
  if (type === "service") {
    const serviceActor = await requireApiAccess(request, "hospitalServices", "read").catch(() => null);
    if (!(serviceActor instanceof NextResponse) && serviceActor) return serviceActor;
  }

  const patientActor = await requireApiAccess(request, "patients", "read").catch(() => null);
  if (!(patientActor instanceof NextResponse) && patientActor) return patientActor;

  return requireApiAccess(request, "cases", "read");
}

async function requireReferenceCreate(request: NextRequest, type: ReferenceOptionType) {
  if (type === "service") {
    return requireApiAccess(request, "hospitalServices", "create");
  }

  const user = await requireAuth(request).catch(() => null);
  if (!user || user instanceof NextResponse) {
    return user ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canManageGeneralReferences(user)) {
    return NextResponse.json({ error: "ليس لديك صلاحية لإضافة خيارات عامة." }, { status: 403 });
  }

  return user;
}

function toOptionRecord(
  type: ReferenceOptionType,
  record: { id: number; name: string; active?: boolean | null; metadata?: unknown | null },
) {
  return {
    id: record.id,
    type,
    name: record.name,
    active: record.active ?? true,
    metadata: (record.metadata as Record<string, unknown> | null | undefined) ?? null,
  };
}

function toJsonValue(value: Record<string, unknown> | undefined) {
  return (value ?? {}) as Prisma.InputJsonValue;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export async function GET(request: NextRequest) {
  try {
  const { searchParams } = new URL(request.url);
  const type = parseType(searchParams.get("type"));
  const category = searchParams.get("category");
  if (!type) {
    return NextResponse.json({ error: "Type is required" }, { status: 400 });
  }
  const actor = await requireReferenceRead(request, type);
  if (actor instanceof NextResponse) return actor;
  try {
    if (type === "hospital" || type === "doctor" || type === "caseType") {
      const records = await prisma.referenceOption.findMany({
        where: { type, active: true },
        orderBy: { name: "asc" },
      });

      const options = records.map((record) => toOptionRecord(type, record));
      if (type === "caseType") {
        const seeded = defaultCaseTypes
          .filter((name) => !options.some((option) => option.name === name))
          .map((name, index) => ({
            id: -1 * (index + 1),
            type,
            name,
            active: true,
            metadata: null,
          }));

        return NextResponse.json({ data: [...seeded, ...options] });
      }

      return NextResponse.json({ data: options });
    }

    if (type === "disease") {
      const diseases = await prisma.disease.findMany({
        orderBy: { name: "asc" },
      });

      return NextResponse.json({
        data: diseases.map((disease) =>
          toOptionRecord("disease", {
            id: disease.id,
            name: disease.name,
            metadata: {
              category: disease.category,
              defaultCost: disease.defaultCost,
              notes: disease.notes,
            },
          }),
        ),
      });
    }

    if (type === "sponsor") {
      const supporters = await prisma.supporter.findMany({
        orderBy: { name: "asc" },
      });

      return NextResponse.json({
        data: supporters.map((supporter) =>
          toOptionRecord("sponsor", {
            id: supporter.id,
            name: supporter.name,
            metadata: {
              phone: supporter.phone,
              supportType: supporter.type,
              notes: supporter.notes,
              contactInfo: supporter.contactInfo,
            },
          }),
        ),
      });
    }

    const where: { active: true; category?: string } = { active: true };
    if (category) {
      where.category = category;
    }

    const services = await prisma.service.findMany({
      where,
      orderBy: { name: "asc" },
    });

    return NextResponse.json({
      data: services.map((service) =>
        toOptionRecord("service", {
          id: service.id,
          name: service.name,
          metadata: {
            category: service.category,
            defaultPrice: service.defaultPrice,
            providerType: service.providerType,
            notes: service.notes,
          },
        }),
      ),
    });
  } catch (error: unknown) {
    console.error("Error fetching reference options:", error);
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to fetch reference options") },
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
  const body = (await request.json()) as Record<string, unknown>;
  const type = parseType(String(body.type ?? ""));
  if (!type) {
    return NextResponse.json({ error: "Type is required" }, { status: 400 });
  }
  const actor = await requireReferenceCreate(request, type);
  if (actor instanceof NextResponse) return actor;
  const name = String(body.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  try {
    if (type === "hospital" || type === "doctor" || type === "caseType") {
      const existing = await prisma.referenceOption.findFirst({
        where: { type, name: { equals: name, mode: "insensitive" } },
      });

      if (existing) {
        return NextResponse.json({ data: toOptionRecord(type, existing) });
      }

      const created = await prisma.referenceOption.create({
        data: {
          type,
          name,
          metadata: toJsonValue(body.metadata as Record<string, unknown> | undefined),
          createdById: actor.id,
        },
      });

      return NextResponse.json({ data: toOptionRecord(type, created) }, { status: 201 });
    }

    if (type === "disease") {
      const existing = await prisma.disease.findFirst({
        where: { name: { equals: name, mode: "insensitive" } },
      });

      if (existing) {
        return NextResponse.json({
          data: toOptionRecord("disease", {
            id: existing.id,
            name: existing.name,
            metadata: {
              category: existing.category,
              defaultCost: existing.defaultCost,
              notes: existing.notes,
            },
          }),
        });
      }

      const metadata = (body.metadata as Record<string, unknown> | undefined) ?? {};
      const created = await prisma.disease.create({
        data: {
          name,
          category: String(metadata.category ?? "").trim() || null,
          defaultCost: Number(metadata.defaultCost ?? 0) || 0,
          notes: String(metadata.notes ?? "").trim() || null,
        },
      });

      return NextResponse.json(
        {
          data: toOptionRecord("disease", {
            id: created.id,
            name: created.name,
            metadata: {
              category: created.category,
              defaultCost: created.defaultCost,
              notes: created.notes,
            },
          }),
        },
        { status: 201 },
      );
    }

    if (type === "sponsor") {
      const existing = await prisma.supporter.findFirst({
        where: { name: { equals: name, mode: "insensitive" } },
      });

      if (existing) {
        return NextResponse.json({
          data: toOptionRecord("sponsor", {
            id: existing.id,
            name: existing.name,
            metadata: {
              phone: existing.phone,
              supportType: existing.type,
              notes: existing.notes,
              contactInfo: existing.contactInfo,
            },
          }),
        });
      }

      const metadata = (body.metadata as Record<string, unknown> | undefined) ?? {};
      const created = await prisma.supporter.create({
        data: {
          name,
          phone: String(metadata.phone ?? "").trim(),
          type: String(metadata.supportType ?? "داعم").trim() || "داعم",
          contactInfo: String(metadata.contactInfo ?? metadata.phone ?? "").trim(),
          notes: String(metadata.notes ?? "").trim() || null,
        },
      });

      return NextResponse.json(
        {
          data: toOptionRecord("sponsor", {
            id: created.id,
            name: created.name,
            metadata: {
              phone: created.phone,
              supportType: created.type,
              notes: created.notes,
              contactInfo: created.contactInfo,
            },
          }),
        },
        { status: 201 },
      );
    }

    const existing = await prisma.service.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
    });

    if (existing) {
      return NextResponse.json({
        data: toOptionRecord("service", {
          id: existing.id,
          name: existing.name,
          metadata: {
            category: existing.category,
            defaultPrice: existing.defaultPrice,
            providerType: existing.providerType,
            notes: existing.notes,
          },
        }),
      });
    }

    const metadata = (body.metadata as Record<string, unknown> | undefined) ?? {};
    const created = await prisma.service.create({
      data: {
        name,
        category: String(metadata.category ?? "").trim() || "Medical",
        defaultPrice: Number(metadata.defaultPrice ?? 0) || 0,
        providerType: String(metadata.providerType ?? "hospital").trim() || "hospital",
        notes: String(metadata.notes ?? "").trim() || null,
      },
    });

    return NextResponse.json(
      {
        data: toOptionRecord("service", {
          id: created.id,
          name: created.name,
          metadata: {
            category: created.category,
            defaultPrice: created.defaultPrice,
            providerType: created.providerType,
            notes: created.notes,
          },
        }),
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("Error creating reference option:", error);
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to create reference option") },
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

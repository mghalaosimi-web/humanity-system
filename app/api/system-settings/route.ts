import { NextRequest, NextResponse } from "next/server";
import { mapDbSystemSettings, mapSystemSettingsPayload } from "@/lib/db-mappers";
import { getAuthenticatedUser, requireManagerAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const defaultEnabledModules = {
  cases: true,
  prisoners: true,
  employees: true,
  finance: true,
  pharmacy: true,
  supplies: true,
  foodBaskets: true,
  reports: true,
  ai: false,
  hospitalServices: true,
};

async function ensureSystemSettings() {
  const existing = await prisma.systemSettings.findUnique({
    where: { id: 1 },
  });

  if (existing) {
    return existing;
  }

  return prisma.systemSettings.create({
    data: {
      id: 1,
      enabledModules: JSON.stringify(defaultEnabledModules),
      generalSettings: JSON.stringify({ autoNotifications: true, dashboardMode: "smart" }),
    },
  });
}

export async function GET(request: NextRequest) {
  const actor = await getAuthenticatedUser(request, { allowPending: true });
  if (actor instanceof NextResponse) {
    return actor;
  }

  const settings = await ensureSystemSettings();
  return NextResponse.json(mapDbSystemSettings(settings));
}

export async function PUT(request: NextRequest) {
  const actor = await requireManagerAccess(request);
  if (actor instanceof NextResponse) {
    return actor;
  }

  const body = (await request.json()) as Record<string, unknown>;
  const payload = mapSystemSettingsPayload(body);

  const settings = await prisma.systemSettings.upsert({
    where: { id: 1 },
    update: payload,
    create: {
      id: 1,
      ...payload,
    },
  });

  return NextResponse.json(mapDbSystemSettings(settings));
}

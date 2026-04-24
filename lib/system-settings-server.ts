import { prisma } from "@/lib/prisma";

export async function getSystemSettingsRecord() {
  return prisma.systemSettings.findUnique({
    where: { id: 1 },
  });
}

export async function isEmergencyModeActiveForOwner(userId: number) {
  const settings = await getSystemSettingsRecord();
  if (!settings || !settings.emergencyModeEnabled || !settings.emergencyModeExpiresAt) {
    return false;
  }

  return (
    settings.emergencyActivatedById === userId &&
    settings.emergencyModeExpiresAt.getTime() > Date.now()
  );
}

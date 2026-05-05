import { prisma } from "@/lib/prisma";

export async function getSetting<T>(key: string, defaultValue: T): Promise<T> {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key }
    });

    if (!setting) return defaultValue;

    switch (setting.type) {
      case "number":
        return parseFloat(setting.value) as unknown as T;
      case "boolean":
        return (setting.value === "true") as unknown as T;
      case "json":
        try {
          return JSON.parse(setting.value) as T;
        } catch {
          return defaultValue;
        }
      default:
        return setting.value as unknown as T;
    }
  } catch (error) {
    console.error(`Error fetching setting ${key}:`, error);
    return defaultValue;
  }
}

export async function setSetting(key: string, value: any, type: string = "string", group: string = "general", userId?: number) {
  const valueStr = typeof value === "object" ? JSON.stringify(value) : String(value);
  
  return prisma.systemSetting.upsert({
    where: { key },
    update: { 
      value: valueStr, 
      type, 
      group, 
      updatedById: userId 
    },
    create: { 
      key, 
      value: valueStr, 
      type, 
      group, 
      updatedById: userId 
    }
  });
}

export async function getSettingsByGroup(group: string) {
  return prisma.systemSetting.findMany({
    where: { group }
  });
}

export async function getAllSettings() {
  return prisma.systemSetting.findMany();
}

import { prisma } from "@/lib/prisma";

export async function getSystemSetting(key: string, defaultValue: any) {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key }
    });
    
    if (!setting) return defaultValue;
    
    if (setting.type === "number") return Number(setting.value);
    if (setting.type === "boolean") return setting.value === "true";
    if (setting.type === "json") return JSON.parse(setting.value);
    
    return setting.value;
  } catch (err) {
    console.error(`Failed to get setting ${key}:`, err);
    return defaultValue;
  }
}

export async function getSystemSettings(keys: string[]) {
  const settings = await prisma.systemSetting.findMany({
    where: { key: { in: keys } }
  });

  const result: Record<string, any> = {};
  for (const key of keys) {
    const setting = settings.find(s => s.key === key);
    if (!setting) {
      result[key] = null;
      continue;
    }
    if (setting.type === "number") result[key] = Number(setting.value);
    else if (setting.type === "boolean") result[key] = setting.value === "true";
    else if (setting.type === "json") {
      try { result[key] = JSON.parse(setting.value); } catch { result[key] = null; }
    }
    else result[key] = setting.value;
  }
  return result;
}

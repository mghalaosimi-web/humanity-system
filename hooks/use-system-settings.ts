"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchSystemSettings, saveSystemSettings as persistSystemSettings } from "@/lib/api-client";

export interface SystemSettings {
  id?: number;
  systemName?: string;
  managerName?: string;
  mainHospital?: string;
  defaultDiscountPercent?: number;
  defaultGovernorate: string;
  defaultHospital: string;
  organizationName: string;
  maxUploadSizeMb: string;
  allowedUploadTypes: string;
  dashboardMode: "smart" | "classic";
  autoNotifications: boolean;
  enabledModules: Record<string, boolean>;
  emergencyModeEnabled?: boolean;
  emergencyModeExpiresAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export const defaultSystemSettings: SystemSettings = {
  systemName: "نظام المؤسسة الإنسانية",
  managerName: "محمد غالب العصيمي",
  mainHospital: "هيئة المستشفى الجمهوري بحجة",
  defaultDiscountPercent: 30,
  defaultGovernorate: "تعز",
  defaultHospital: "هيئة المستشفى الجمهوري",
  organizationName: "المؤسسة الإنسانية",
  maxUploadSizeMb: "10",
  allowedUploadTypes: "PDF, JPG, PNG, DOCX",
  dashboardMode: "smart",
  autoNotifications: true,
  enabledModules: {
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
  },
  emergencyModeEnabled: false,
  emergencyModeExpiresAt: null,
};

export function useSystemSettings() {
  const [settings, setSettings] = useState<SystemSettings>(defaultSystemSettings);
  const [isReady, setIsReady] = useState(false);

  const refresh = useCallback(async () => {
    const serverSettings = await fetchSystemSettings();
    const rawSettings = serverSettings as unknown as Record<string, unknown>;
    const generalSettings =
      "generalSettings" in rawSettings
        ? (rawSettings.generalSettings as Record<string, unknown> | undefined)
        : undefined;

    const normalized: SystemSettings = {
      ...defaultSystemSettings,
      ...serverSettings,
      defaultHospital: serverSettings.mainHospital ?? defaultSystemSettings.defaultHospital,
      maxUploadSizeMb: String(generalSettings?.maxUploadSizeMb ?? defaultSystemSettings.maxUploadSizeMb),
      allowedUploadTypes: String(
        generalSettings?.allowedUploadTypes ?? defaultSystemSettings.allowedUploadTypes,
      ),
      dashboardMode:
        generalSettings?.dashboardMode === "classic" ? "classic" : defaultSystemSettings.dashboardMode,
      autoNotifications:
        typeof generalSettings?.autoNotifications === "boolean"
          ? generalSettings.autoNotifications
          : defaultSystemSettings.autoNotifications,
    };

    setSettings(normalized);
    setIsReady(true);
    return normalized;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh().catch(() => {
        setSettings(defaultSystemSettings);
        setIsReady(true);
      });
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [refresh]);

  const saveSettings = async (nextSettings: SystemSettings) => {
    setSettings(nextSettings);

    const saved = await persistSystemSettings({
      systemName: nextSettings.systemName,
      managerName: nextSettings.managerName,
      mainHospital: nextSettings.mainHospital ?? nextSettings.defaultHospital,
      defaultDiscountPercent: nextSettings.defaultDiscountPercent ?? 30,
      organizationName: nextSettings.organizationName,
      defaultGovernorate: nextSettings.defaultGovernorate,
      enabledModules: nextSettings.enabledModules,
      generalSettings: {
        maxUploadSizeMb: nextSettings.maxUploadSizeMb,
        allowedUploadTypes: nextSettings.allowedUploadTypes,
        dashboardMode: nextSettings.dashboardMode,
        autoNotifications: nextSettings.autoNotifications,
      },
      emergencyModeEnabled: nextSettings.emergencyModeEnabled,
      emergencyModeExpiresAt: nextSettings.emergencyModeExpiresAt,
    });

    setSettings({
      ...nextSettings,
      id: saved.id,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    });
  };

  return { settings, isReady, saveSettings, refresh };
}

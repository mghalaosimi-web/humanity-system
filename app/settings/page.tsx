"use client";

import { useEffect, useMemo, useState } from "react";
import ConfirmDialog from "@/components/feedback/confirm-dialog";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";

const SETTINGS_CACHE_KEY = "settings_page_cache_v1";
const SETTINGS_CACHE_TTL_MS = 5 * 60 * 1000;
const PRINT_SETTINGS_CACHE_KEY = "print_settings_cache";

function persistSettingsCache(values: Record<string, string | number | boolean>) {
  try {
    sessionStorage.setItem(
      SETTINGS_CACHE_KEY,
      JSON.stringify({ values, cachedAt: Date.now() }),
    );
  } catch {
    // ignore cache write failure
  }
}

function readSettingsCache() {
  try {
    const cached = sessionStorage.getItem(SETTINGS_CACHE_KEY);
    if (!cached) {
      return null;
    }

    const parsed = JSON.parse(cached) as {
      values?: Record<string, string | number | boolean>;
      cachedAt?: number;
    };

    if (parsed.values && parsed.cachedAt && Date.now() - parsed.cachedAt < SETTINGS_CACHE_TTL_MS) {
      return parsed.values;
    }
  } catch {
    // ignore cache read failure
  }

  return null;
}

const SETTING_GROUPS = [
  { id: "general", label: "ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط¤ط³ط³ط©" },
  { id: "identity", label: "ط§ظ„ظ‡ظˆظٹط© ظˆط§ظ„ط´ط¹ط§ط±" },
  { id: "print", label: "ط§ظ„ط·ط¨ط§ط¹ط© ظˆط§ظ„ظپظˆط§طھظٹط±" },
  { id: "reports", label: "ط§ظ„طھظ‚ط§ط±ظٹط±" },
  { id: "finance", label: "ط§ظ„ظ…ط§ظ„ظٹط©" },
  { id: "pharmacy", label: "ط§ظ„طµظٹط¯ظ„ظٹط©" },
  { id: "private", label: "ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ط®ط§طµط©" },
  { id: "security", label: "ط§ظ„ط£ظ…ط§ظ† ظˆط§ظ„ط¬ظ„ط³ط§طھ" },
  { id: "notifications", label: "ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ" },
  { id: "system", label: "ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ" },
];

type SettingSchema = {
  key: string;
  label: string;
  description: string;
  type: "string" | "number" | "boolean";
};

const DEFAULT_SETTINGS_MAP: Record<string, SettingSchema[]> = {
  general: [
    { key: "system_name", label: "ط§ط³ظ… ط§ظ„ظ†ط¸ط§ظ…", description: "ط§ظ„ط§ط³ظ… ط§ظ„ط¸ط§ظ‡ط± ط¯ط§ط®ظ„ ط§ظ„ظ†ط¸ط§ظ….", type: "string" },
    { key: "organization_name", label: "ط§ط³ظ… ط§ظ„ظ…ط¤ط³ط³ط©", description: "ط§ظ„ط§ط³ظ… ط§ظ„ط±ط³ظ…ظٹ ظ„ظ„ظ…ط¤ط³ط³ط©.", type: "string" },
    { key: "contact_phone", label: "ظ‡ط§طھظپ ط§ظ„طھظˆط§طµظ„", description: "ط§ظ„ط±ظ‚ظ… ط§ظ„ظ…ط¹طھظ…ط¯ ظپظٹ ط§ظ„طھظˆط§طµظ„.", type: "string" },
    { key: "address", label: "ط§ظ„ط¹ظ†ظˆط§ظ† ط§ظ„ط±ط¦ظٹط³ظٹ", description: "ط§ظ„ط¹ظ†ظˆط§ظ† ط§ظ„ظپط¹ظ„ظٹ ظ„ظ„ظ…ظ‚ط± ط§ظ„ط±ط¦ظٹط³ظٹ.", type: "string" },
  ],
  identity: [
    { key: "logo_url", label: "ظ…ط³ط§ط± ط§ظ„ط´ط¹ط§ط± (URL)", description: "ط±ط§ط¨ط· ظ„طµظˆط±ط© ط§ظ„ط´ط¹ط§ط± ظ„ط¹ط±ط¶ظ‡ ظپظٹ ط§ظ„ظ†ط¸ط§ظ….", type: "string" },
    { key: "theme", label: "ط§ظ„ظˆط¶ط¹", description: "ط«ظٹظ… ط§ظ„ظ†ط¸ط§ظ… ط§ظ„ط­ط§ظ„ظٹ (ظپط§طھط­/ظ…ط¸ظ„ظ…).", type: "string" },
    { key: "primary_color", label: "ط§ظ„ظ„ظˆظ† ط§ظ„ط±ط¦ظٹط³ظٹ", description: "ظ„ظˆظ† ط§ظ„ظ‡ظˆظٹط© ط§ظ„ط£ط³ط§ط³ظٹط© (Hex code).", type: "string" },
  ],
  print: [
    { key: "print_header_text", label: "طھط±ظˆظٹط³ط© ط§ظ„ط·ط¨ط§ط¹ط©", description: "ط§ظ„ظ†طµ ط§ظ„ط°ظٹ ظٹط¸ظ‡ط± ظپظٹ ط£ط¹ظ„ظ‰ ط§ظ„طھظ‚ط§ط±ظٹط±.", type: "string" },
    { key: "stamp_url", label: "ظ…ط³ط§ط± ط§ظ„ط®طھظ… (URL)", description: "ط±ط§ط¨ط· ظ„طµظˆط±ط© ط§ظ„ط®طھظ… ط§ظ„ط±ط³ظ…ظٹ ظ„ظ„ط·ط¨ط§ط¹ط©.", type: "string" },
    { key: "signature_url", label: "ظ…ط³ط§ط± ط§ظ„طھظˆظ‚ظٹط¹ (URL)", description: "ط±ط§ط¨ط· ظ„طµظˆط±ط© ط§ظ„طھظˆظ‚ظٹط¹ ط§ظ„ط§ظپطھط±ط§ط¶ظٹ.", type: "string" },
    { key: "reference_format", label: "طھظ†ط³ظٹظ‚ ط§ظ„ط±ظ‚ظ… ط§ظ„ظ…ط±ط¬ط¹ظٹ", description: "ظ…ط«ط§ظ„: REP-YYYY-MM-DD", type: "string" },
  ],
  reports: [
    { key: "default_report_period", label: "ط§ظ„ظپطھط±ط© ط§ظ„ط§ظپطھط±ط§ط¶ظٹط©", description: "ط§ظ„ظپطھط±ط© ط§ظ„ط²ظ…ظ†ظٹط© ط§ظ„ط§ظپطھط±ط§ط¶ظٹط© ط¹ظ†ط¯ ظپطھط­ ط§ظ„طھظ‚ط§ط±ظٹط±.", type: "string" },
    { key: "hide_empty_sections", label: "ط¥ط®ظپط§ط، ط§ظ„ط£ظ‚ط³ط§ظ… ط§ظ„ظپط§ط±ط؛ط©", description: "ط¹ط¯ظ… ط·ط¨ط§ط¹ط© ط§ظ„ط£ظ‚ط³ط§ظ… ط§ظ„طھظٹ ظ„ط§ طھط­طھظˆظٹ ط¹ظ„ظ‰ ط¨ظٹط§ظ†ط§طھ.", type: "boolean" },
  ],
  finance: [
    { key: "default_currency", label: "ط§ظ„ط¹ظ…ظ„ط© ط§ظ„ط§ظپطھط±ط§ط¶ظٹط©", description: "ط¹ظ…ظ„ط© ط§ظ„طھظ‚ط§ط±ظٹط± ظˆط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„ظ…ط§ظ„ظٹط©.", type: "string" },
    { key: "max_case_limit", label: "ط§ظ„ط­ط¯ ط§ظ„ط£ط¹ظ„ظ‰ ظ„ظ„ط­ط§ظ„ط©", description: "ط³ظ‚ظپ ط§ظپطھط±ط§ط¶ظٹ ظ„ظ„ظ…ظ„ظپط§طھ ط§ظ„ط·ط¨ظٹط©.", type: "number" },
    { key: "warning_percentage", label: "ظ†ط³ط¨ط© ط§ظ„طھظ†ط¨ظٹظ‡", description: "ظ…طھظ‰ ظٹط¸ظ‡ط± طھظ†ط¨ظٹظ‡ ظ‚ط¨ظ„ ظ†ظپط§ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯.", type: "number" },
  ],
  pharmacy: [
    { key: "enable_expiry_alert", label: "طھظ†ط¨ظٹظ‡ ط§ظ„طµظ„ط§ط­ظٹط©", description: "طھظپط¹ظٹظ„ طھظ†ط¨ظٹظ‡ط§طھ ظ‚ط±ط¨ ط§ظ„ط§ظ†طھظ‡ط§ط،.", type: "boolean" },
    { key: "expiry_alert_days", label: "ط£ظٹط§ظ… ط§ظ„طھظ†ط¨ظٹظ‡", description: "ط¹ط¯ط¯ ط§ظ„ط£ظٹط§ظ… ظ‚ط¨ظ„ ط§ظ†طھظ‡ط§ط، ط§ظ„طµظ„ط§ط­ظٹط©.", type: "number" },
    { key: "enable_low_stock_alert", label: "طھظ†ط¨ظٹظ‡ ط§ظ„ظ…ط®ط²ظˆظ†", description: "طھظ†ط¨ظٹظ‡ ط¹ظ†ط¯ ط§ظ†ط®ظپط§ط¶ ط§ظ„ظ…ط®ط²ظˆظ†.", type: "boolean" },
  ],
  private: [
    { key: "enable_private_dispense", label: "طھظپط¹ظٹظ„ ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ط®ط§طµط©", description: "ط¥ط¸ظ‡ط§ط± ظ‚ط³ظ… ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ط®ط§طµط© ظ„ظ„ظ…ط§ظ„ظƒ.", type: "boolean" },
    { key: "hide_private_from_reports", label: "ط¹ط²ظ„ ط¹ظ† ط§ظ„طھظ‚ط§ط±ظٹط±", description: "ط¥ط®ظپط§ط، ظ…ط§ظ„ظٹط© ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ط®ط§طµط© ظ…ظ† ط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ط¹ط§ظ…ط©.", type: "boolean" },
  ],
  security: [
    { key: "maintenance_mode", label: "ظˆط¶ط¹ ط§ظ„طµظٹط§ظ†ط©", description: "ط¥ظٹظ‚ط§ظپ ط§ظ„ط§ط³طھط®ط¯ط§ظ… ط§ظ„ط¹ط§ظ… ظ„ظ„ظ…ظˆط¸ظپظٹظ† ط£ط«ظ†ط§ط، ط§ظ„طھط­ط¯ظٹط«ط§طھ.", type: "boolean" },
    { key: "enable_audit_log", label: "طھظپط¹ظٹظ„ ط³ط¬ظ„ ط§ظ„ظ†ط´ط§ط·", description: "طھط³ط¬ظٹظ„ ط¬ظ…ظٹط¹ ط§ظ„ط­ط±ظƒط§طھ ظ„ط؛ط±ط¶ ط§ظ„طھط¯ظ‚ظٹظ‚.", type: "boolean" },
    { key: "session_timeout_minutes", label: "ظ…ظ‡ظ„ط© ط§ظ„ط¬ظ„ط³ط© (ط¯ظ‚ط§ط¦ظ‚)", description: "ط¥ط؛ظ„ط§ظ‚ ط§ظ„ط¬ظ„ط³ط© طھظ„ظ‚ط§ط¦ظٹط§ظ‹ ط¨ط¹ط¯ ظ…ط¯ط© ظ…ظ† ط§ظ„ط®ظ…ظˆظ„.", type: "number" },
  ],
  notifications: [
    { key: "enable_notifications", label: "طھظپط¹ظٹظ„ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ", description: "طھط´ط؛ظٹظ„ ط§ظ„طھظ†ط¨ظٹظ‡ط§طھ ط§ظ„ط¹ط§ظ…ط© ظ„ظ„ظ†ط¸ط§ظ….", type: "boolean" },
    { key: "enable_email_notifications", label: "ط¥ط´ط¹ط§ط±ط§طھ ط§ظ„ط¨ط±ظٹط¯", description: "ط¥ط±ط³ط§ظ„ ظ…ظ„ط®طµط§طھ ظˆطھظ‚ط§ط±ظٹط± ط¹ط¨ط± ط§ظ„ط¨ط±ظٹط¯.", type: "boolean" },
  ],
  system: [
    { key: "enable_backup", label: "ط§ظ„ظ†ط³ط® ط§ظ„طھظ„ظ‚ط§ط¦ظٹ", description: "ط¥ط¯ط§ط±ط© ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ ط§ظ„طھظ„ظ‚ط§ط¦ظٹ.", type: "boolean" },
  ],
};

export default function SettingsPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const [activeTab, setActiveTab] = useState("general");
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [error, setError] = useState("");
  const [localValues, setLocalValues] = useState<Record<string, string | number | boolean>>({});
  const [confirmBackup, setConfirmBackup] = useState(false);
  const [backupRunning, setBackupRunning] = useState(false);

  const canUpdateSettings = !!user && canUserPerform(user, "settings", "update");
  const canCreateSettings = !!user && canUserPerform(user, "settings", "create");

  const currentSettings = DEFAULT_SETTINGS_MAP[activeTab] || [];

  useEffect(() => {
    void fetchSettings();
  }, []);

  const fetchSettings = async () => {
    const cachedValues = readSettingsCache();
    if (cachedValues) {
      setLocalValues(cachedValues);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/settings");
      const data = (await res.json()) as {
        data?: Array<{ key: string; value: string; type: "string" | "number" | "boolean" }>;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || "طھط¹ط°ط± طھط­ظ…ظٹظ„ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ.");
      }

      const settingsMap: Record<string, string | number | boolean> = {};
      (data.data ?? []).forEach((setting) => {
        if (setting.type === "boolean") {
          settingsMap[setting.key] = setting.value === "true";
        } else if (setting.type === "number") {
          settingsMap[setting.key] = Number(setting.value || 0);
        } else {
          settingsMap[setting.key] = setting.value;
        }
      });
      setLocalValues(settingsMap);
      persistSettingsCache(settingsMap);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : "طھط¹ط°ط± طھط­ظ…ظٹظ„ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (key: string, type: SettingSchema["type"], group: string) => {
    if (!canUpdateSettings) {
      toast.error("ظ„ظٹط³ ظ„ط¯ظٹظƒ طµظ„ط§ط­ظٹط© ظ„ظ„طھط¹ط¯ظٹظ„");
      return;
    }

    setSavingKey(key);
    try {
      const value = localValues[key];
      const res = await fetch(`/api/settings/${key}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value, type, group }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "ظپط´ظ„ ط­ظپط¸ ط§ظ„ط¥ط¹ط¯ط§ط¯.");
      }

      persistSettingsCache({ ...localValues, [key]: value });
      sessionStorage.removeItem(PRINT_SETTINGS_CACHE_KEY);
      toast.success("طھظ… ط­ظپط¸ ط§ظ„ط¥ط¹ط¯ط§ط¯", "طھظ… طھط­ط¯ظٹط« ط§ظ„ظ‚ظٹظ…ط© ط¨ظ†ط¬ط§ط­.");
    } catch (saveError) {
      toast.error(
        "ظپط´ظ„ ط§ظ„ط­ظپط¸",
        saveError instanceof Error ? saveError.message : "طھط¹ط°ط± ط­ظپط¸ ط§ظ„ط¥ط¹ط¯ط§ط¯.",
      );
    } finally {
      setSavingKey("");
    }
  };

  const handleCreateBackup = async () => {
    setBackupRunning(true);
    try {
      const res = await fetch("/api/backup", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "طھط¹ط°ط± ط¥ظ†ط´ط§ط، ط§ظ„ظ†ط³ط®ط© ط§ظ„ط§ط­طھظٹط§ط·ظٹط©.");
      }

      toast.success("طھظ… ط¥ظ†ط´ط§ط، ط§ظ„ظ†ط³ط®ط© ط§ظ„ط§ط­طھظٹط§ط·ظٹط©", "ط§ظƒطھظ…ظ„طھ ط§ظ„ط¹ظ…ظ„ظٹط© ط¨ظ†ط¬ط§ط­.");
    } catch (backupError) {
      toast.error(
        "ظپط´ظ„ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ",
        backupError instanceof Error ? backupError.message : "طھط¹ط°ط± ط¥ظ†ط´ط§ط، ط§ظ„ظ†ط³ط®ط© ط§ظ„ط§ط­طھظٹط§ط·ظٹط©.",
      );
    } finally {
      setBackupRunning(false);
      setConfirmBackup(false);
    }
  };

  const systemActions = useMemo(
    () => [
      {
        label: "ط¥ظ†ط´ط§ط، ظ†ط³ط®ط© ط§ط­طھظٹط§ط·ظٹط©",
        description: "ظٹظ†ط´ط¦ ظ†ط³ط®ط© ط§ط­طھظٹط§ط·ظٹط© ظپظˆط±ظٹط© ظ…ظ† ط§ظ„ظ†ط¸ط§ظ….",
        action: () => setConfirmBackup(true),
        visible: canCreateSettings,
      },
      {
        label: "ط§ط³طھط¹ط§ط¯ط© ظ†ط³ط®ط©",
        description: "ظ‡ط°ظ‡ ط§ظ„ط¹ظ…ظ„ظٹط© طھطھط·ظ„ط¨ طھط¯ط®ظ„ ط§ظ„ط¯ط¹ظ… ط§ظ„ظپظ†ظٹ ظ„طھظپط§ط¯ظٹ طھط¹ط§ط±ط¶ ط§ظ„ط¬ظ„ط³ط§طھ ط§ظ„ط­ظٹط©.",
        action: () =>
          toast.info(
            "ط§ط³طھط¹ط§ط¯ط© ط§ظ„ظ†ط³ط®ط© طھط­طھط§ط¬ ط¯ط¹ظ…ظ‹ط§ ظپظ†ظٹظ‹ط§",
            "طھظˆط§طµظ„ ظ…ط¹ ط§ظ„ط¯ط¹ظ… ط§ظ„ظپظ†ظٹ ظ„طھظ†ظپظٹط° ط§ظ„ط§ط³طھط¹ط§ط¯ط© ط¨ط£ظ…ط§ظ†.",
          ),
        visible: canUpdateSettings,
      },
    ],
    [canCreateSettings, canUpdateSettings, toast],
  );

  return (
    <ProtectedPage section="settings">
      <div className="page-shell space-y-8">
        <section className="hero-panel p-6 lg:p-8">
          <p className="text-sm font-bold text-[var(--accent-strong)]">ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ</p>
          <h1 className="mt-3 text-3xl font-black md:text-5xl">ط¥ط¯ط§ط±ط© ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ†ط¸ط§ظ…</h1>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--muted)]">
            ظˆط§ط¬ظ‡ط© ظ…ظˆط­ط¯ط© ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ†ط¸ط§ظ…طŒ ظ…ط¹ ط­ظپط¸ ظ…ط¨ط§ط´ط± ظˆط±ط³ط§ط¦ظ„ ظˆط§ط¶ط­ط© ظˆطµظ„ط§ط­ظٹط§طھ ظ…ط¨ظ†ظٹط© ط¹ظ„ظ‰
            RBAC ط¨ط¯ظ„ ظپط­طµ ط£ط³ظ…ط§ط، ط§ظ„ط£ط¯ظˆط§ط±.
          </p>
        </section>

        <section className="flex flex-wrap gap-2">
          {SETTING_GROUPS.map((group) => (
            <button
              key={group.id}
              type="button"
              onClick={() => setActiveTab(group.id)}
              className={`rounded-2xl px-5 py-3 text-sm font-black transition ${
                activeTab === group.id
                  ? "bg-[var(--accent)] text-slate-950"
                  : "border border-[var(--border-color)] bg-[var(--surface-2)]"
              }`}
            >
              {group.label}
            </button>
          ))}
        </section>

        {loading ? <LoadingBlock label="ط¬ط§ط±ظچ طھط­ظ…ظٹظ„ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ..." /> : null}

        {error ? (
          <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        ) : null}

        {!loading && !error ? (
          <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="space-y-4">
              {currentSettings.length === 0 ? (
                <EmptyState
                  title="ظ„ط§ طھظˆط¬ط¯ ط¥ط¹ط¯ط§ط¯ط§طھ ظ„ظ‡ط°ط§ ط§ظ„ظ‚ط³ظ…"
                  description="ظ„ظ… طھظڈط¹ط±ظ‘ظپ ط¥ط¹ط¯ط§ط¯ط§طھ ظ„ظ‡ط°ط§ ط§ظ„ظ‚ط³ظ… ط¨ط¹ط¯."
                />
              ) : (
                currentSettings.map((setting) => (
                  <div
                    key={setting.key}
                    className="glass-panel rounded-[1.75rem] p-5"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <h2 className="text-xl font-black">{setting.label}</h2>
                        <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
                          {setting.description}
                        </p>
                        <code className="mt-2 block text-xs text-[var(--muted)]">{setting.key}</code>
                      </div>

                      <div className="w-full lg:w-72">
                        {setting.type === "boolean" ? (
                          <button
                            type="button"
                            disabled={!canUpdateSettings || savingKey === setting.key}
                            onClick={() => {
                              const nextValue = !localValues[setting.key];
                              setLocalValues((current) => ({ ...current, [setting.key]: nextValue }));
                              void handleSave(setting.key, setting.type, activeTab);
                            }}
                            className={`flex h-12 w-24 items-center rounded-full p-1 transition disabled:opacity-60 ${
                              localValues[setting.key] ? "bg-[var(--accent)]" : "bg-slate-700"
                            }`}
                          >
                            <span
                              className={`h-10 w-10 rounded-full bg-white transition ${
                                localValues[setting.key] ? "translate-x-12" : "translate-x-0"
                              }`}
                            />
                          </button>
                        ) : (
                          <input
                            type={setting.type === "number" ? "number" : "text"}
                            value={String(localValues[setting.key] ?? "")}
                            disabled={!canUpdateSettings}
                            onChange={(event) =>
                              setLocalValues((current) => ({
                                ...current,
                                [setting.key]:
                                  setting.type === "number"
                                    ? Number(event.target.value || 0)
                                    : event.target.value,
                              }))
                            }
                            onBlur={() => void handleSave(setting.key, setting.type, activeTab)}
                            className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 outline-none transition focus:border-[var(--accent)]/60 disabled:opacity-60"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-4">
              <div className="glass-panel rounded-[1.75rem] p-5">
                <h2 className="text-2xl font-black">ط­ط§ظ„ط© ط§ظ„طµظ„ط§ط­ظٹط©</h2>
                <div className="mt-4 space-y-3">
                  <StatusRow
                    label="طھط¹ط¯ظٹظ„ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ"
                    value={canUpdateSettings ? "ظ…ط³ظ…ظˆط­" : "ط؛ظٹط± ظ…ط³ظ…ظˆط­"}
                  />
                  <StatusRow
                    label="ط¥ط¬ط±ط§ط،ط§طھ ط§ظ„ظ†ط¸ط§ظ…"
                    value={canCreateSettings ? "ظ…ط³ظ…ظˆط­" : "ط؛ظٹط± ظ…ط³ظ…ظˆط­"}
                  />
                </div>
              </div>

              {activeTab === "system" ? (
                <div className="glass-panel rounded-[1.75rem] p-5">
                  <h2 className="text-2xl font-black">ط£ط¯ظˆط§طھ ط§ظ„ظ†ط¸ط§ظ…</h2>
                  <div className="mt-4 space-y-3">
                    {systemActions
                      .filter((item) => item.visible)
                      .map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={item.action}
                          className="block w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4 text-right transition hover:border-[var(--accent)]/40"
                        >
                          <p className="font-black">{item.label}</p>
                          <p className="mt-1 text-sm text-[var(--muted)]">{item.description}</p>
                        </button>
                      ))}
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmBackup}
        title="ط¥ظ†ط´ط§ط، ظ†ط³ط®ط© ط§ط­طھظٹط§ط·ظٹط©"
        description="ط³ظٹطھظ… طھظ†ظپظٹط° ظ†ط³ط®ط© ط§ط­طھظٹط§ط·ظٹط© ظ„ظ„ظ†ط¸ط§ظ… ط§ظ„ط¢ظ†. ظ‡ظ„ طھط±ظٹط¯ ط§ظ„ظ…طھط§ط¨ط¹ط©طں"
        confirmLabel="ط¨ط¯ط، ط§ظ„ظ†ط³ط®"
        loading={backupRunning}
        tone="primary"
        onCancel={() => setConfirmBackup(false)}
        onConfirm={() => void handleCreateBackup()}
      />
    </ProtectedPage>
  );
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
      <p className="text-sm text-[var(--muted)]">{label}</p>
      <p className="mt-2 font-black">{value}</p>
    </div>
  );
}


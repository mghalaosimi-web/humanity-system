"use client";

import { useEffect, useState } from "react";

export type PrintSettings = {
  organizationName: string;
  logoUrl: string;
  stampUrl: string;
  signatureUrl: string;
  headerText: string;
  contactPhone: string;
  referenceFormat: string;
  invoicePrefix: string;
  reportPrefix: string;
};

const CACHE_KEY = "print_settings_cache";

const DEFAULTS: PrintSettings = {
  organizationName: "M.GH.AL ERP",
  logoUrl: "",
  stampUrl: "",
  signatureUrl: "",
  headerText: "الإنسانية تجمعنا",
  contactPhone: "",
  referenceFormat: "REP-YYYYMMDD-HHMMSS",
  invoicePrefix: "INV",
  reportPrefix: "REP",
};

function parseSetting(
  data: Array<{ key: string; value: string; type: string }>,
  key: string,
  fallback: string,
): string {
  const found = data.find((item) => item.key === key);
  return found?.value?.trim() || fallback;
}

export function usePrintSettings(): { settings: PrintSettings; loading: boolean } {
  const [settings, setSettings] = useState<PrintSettings>(DEFAULTS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Try sessionStorage cache first
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        setSettings(JSON.parse(cached) as PrintSettings);
        setLoading(false);
        return;
      }
    } catch {
      // sessionStorage unavailable (SSR or incognito) — ignore
    }

    let cancelled = false;

    async function fetchSettings() {
      try {
        const res = await fetch("/api/settings", {
          credentials: "same-origin",
          headers: { Accept: "application/json" },
        });

        if (!res.ok) {
          // Non-fatal: fall back to defaults
          if (!cancelled) setLoading(false);
          return;
        }

        const payload = (await res.json()) as {
          data?: Array<{ key: string; value: string; type: string }>;
        };

        const data = payload.data ?? [];

        const parsed: PrintSettings = {
          organizationName: parseSetting(data, "organization_name", DEFAULTS.organizationName),
          logoUrl: parseSetting(data, "logo_url", DEFAULTS.logoUrl),
          stampUrl: parseSetting(data, "stamp_url", DEFAULTS.stampUrl),
          signatureUrl: parseSetting(data, "signature_url", DEFAULTS.signatureUrl),
          headerText: parseSetting(data, "print_header_text", DEFAULTS.headerText),
          contactPhone: parseSetting(data, "contact_phone", DEFAULTS.contactPhone),
          referenceFormat: parseSetting(data, "reference_format", DEFAULTS.referenceFormat),
          invoicePrefix: parseSetting(data, "invoice_prefix", DEFAULTS.invoicePrefix),
          reportPrefix: parseSetting(data, "report_prefix", DEFAULTS.reportPrefix),
        };

        if (!cancelled) {
          setSettings(parsed);
          try {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify(parsed));
          } catch {
            // ignore write failure
          }
        }
      } catch {
        // Network error — silently fall back to defaults
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchSettings();

    return () => {
      cancelled = true;
    };
  }, []);

  return { settings, loading };
}

import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { buildPatientImportPreview } from "@/lib/patient-import";
import type { ImportSourceRow, PatientImportMapping } from "@/types/import";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const settingsAccess = await requireApiAccess(request, "settings", "read").catch(() => null);
  if (settingsAccess instanceof NextResponse) {
    return settingsAccess;
  }

  const patientAccess = await requireApiAccess(request, "patients", "read").catch(() => null);
  if (patientAccess instanceof NextResponse) {
    return patientAccess;
  }

  try {
    const body = (await request.json()) as {
      rows?: ImportSourceRow[];
      mapping?: PatientImportMapping;
    };

    const rows = Array.isArray(body.rows) ? body.rows : [];
    const mapping = body.mapping ?? {};

    if (rows.length === 0) {
      return jsonUtf8({ error: "لا توجد صفوف صالحة للمعاينة." }, { status: 400 });
    }

    const preview = await buildPatientImportPreview({ rows, mapping });
    return jsonUtf8(preview);
  } catch (error) {
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "تعذر إنشاء معاينة الاستيراد." },
      { status: 500 },
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { buildPatientImportPreview } from "@/lib/patient-import";
import { prisma } from "@/lib/prisma";
import type { ImportSourceRow, PatientImportCommitResponse, PatientImportMapping } from "@/types/import";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const settingsAccess = await requireApiAccess(request, "settings", "update").catch(() => null);
  if (settingsAccess instanceof NextResponse) {
    return settingsAccess;
  }

  const actor = await requireApiAccess(request, "patients", "create").catch(() => null);
  if (actor instanceof NextResponse || !actor) {
    return actor instanceof NextResponse ? actor : jsonUtf8({ error: "غير مصرح." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      rows?: ImportSourceRow[];
      mapping?: PatientImportMapping;
      skipDuplicates?: boolean;
    };

    const rows = Array.isArray(body.rows) ? body.rows : [];
    const mapping = body.mapping ?? {};
    const skipDuplicates = body.skipDuplicates !== false;

    if (rows.length === 0) {
      return jsonUtf8({ error: "لا توجد صفوف جاهزة للاعتماد." }, { status: 400 });
    }

    const preview = await buildPatientImportPreview({ rows, mapping });
    const result: PatientImportCommitResponse = {
      target: "patients",
      totalRows: preview.summary.totalRows,
      importedRows: 0,
      skippedRows: 0,
      failedRows: 0,
      duplicateRows: preview.summary.duplicateRows,
      errors: [],
    };

    for (const row of preview.rows) {
      if (row.status === "invalid") {
        result.failedRows += 1;
        result.errors.push({
          rowNumber: row.rowNumber,
          message: row.errors.join(" | "),
        });
        continue;
      }

      if (row.status === "duplicate") {
        result.skippedRows += 1;
        if (!skipDuplicates) {
          result.errors.push({
            rowNumber: row.rowNumber,
            message: "تم إيقاف هذا الصف لأنه يحمل مؤشرات تكرار محتملة، ولم يتم حفظه حفاظًا على السجلات الحالية.",
          });
        }
        continue;
      }

      try {
        await prisma.patient.create({
          data: {
            fullName: row.mapped.fullName,
            phone: row.mapped.phone,
            age: row.mapped.age,
            gender: row.mapped.gender,
            city: row.mapped.city,
            notes: row.mapped.notes,
            createdById: actor.id,
            ...(row.mapped.createdAt ? { createdAt: new Date(row.mapped.createdAt) } : {}),
          },
        });

        result.importedRows += 1;
      } catch (error) {
        result.failedRows += 1;
        result.errors.push({
          rowNumber: row.rowNumber,
          message: error instanceof Error ? error.message : "تعذر حفظ هذا الصف في قاعدة البيانات.",
        });
      }
    }

    return jsonUtf8(result);
  } catch (error) {
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "تعذر اعتماد عملية الاستيراد." },
      { status: 500 },
    );
  }
}

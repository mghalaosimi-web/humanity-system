import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit-server";
import * as XLSX from "xlsx";
import JSZip from "jszip";

import { buildPatientImportPreview } from "@/lib/patient-import";
import { buildMedicineImportPreview } from "@/lib/medicine-import";
import { buildPrisonerImportPreview } from "@/lib/prisoner-import";

export const runtime = "nodejs";

const CHUNK_SIZE = 50;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ module: string; action: string }> }
) {
  try {
  const { module, action } = await params;
  const settingsAccess = await requireApiAccess(request, "settings", action === "execute" ? "update" : "read").catch(() => null);
  if (settingsAccess instanceof NextResponse) {
    return settingsAccess;
  }
  const domainMap: Record<string, string> = {
    patients: "patients",
    medicines: "pharmacy",
    prisoners: "prisoners"
  };
  const domain = domainMap[module];
  if (!domain) {
    return jsonUtf8({ error: "اسم الوحدة غير صالح." }, { status: 400 });
  }
  const domainAccess = await requireApiAccess(request, domain as any, action === "execute" ? "create" : "read").catch(() => null);
  if (domainAccess instanceof NextResponse || !domainAccess) {
    return domainAccess instanceof NextResponse ? domainAccess : jsonUtf8({ error: "غير مصرح." }, { status: 403 });
  }
  try {
    // Action 1: Upload (Parse Excel/CSV/DOCX file)
    if (action === "upload") {
      let formData: FormData;
      try {
        formData = await request.formData();
      } catch (formError) {
        console.error("[Import Upload] FormData parse error:", formError);
        return jsonUtf8({ error: "ملف غير صالح: تعذر قراءة البيانات المرسلة. تأكد من إرسال الملف بصيغة multipart/form-data." }, { status: 400 });
      }

      const file = formData.get("file") as File | null;

      if (!file) {
        return jsonUtf8({ error: "لم يتم رفع أي ملف. أضف الملف بالاسم 'file' في النموذج." }, { status: 400 });
      }

      // Validate file size (max 20MB)
      if (file.size > 20 * 1024 * 1024) {
        return jsonUtf8({ error: "حجم الملف يتجاوز الحد المسموح (20 ميجابايت)." }, { status: 400 });
      }

      if (file.size === 0) {
        return jsonUtf8({ error: "الملف المرفوع فارغ." }, { status: 400 });
      }

      let headers: string[] = [];
      let rows: Record<string, string>[] = [];
      
      try {
        const bytes = await file.arrayBuffer();
        const fileName = file.name || "";
        const isWord = fileName.endsWith(".docx") || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

        if (isWord) {
          try {
            const parsed = await parseDocx(bytes);
            headers = parsed.headers;
            rows = parsed.rows;
          } catch (docxError) {
            console.error("[Import Upload] Docx parse error:", docxError);
            return jsonUtf8({ error: docxError instanceof Error ? docxError.message : "ملف Word غير صالح: تعذر قراءة البيانات." }, { status: 400 });
          }
        } else {
          let wb: ReturnType<typeof XLSX.read>;
          try {
            const uint8 = new Uint8Array(bytes);
            wb = XLSX.read(uint8, { type: "array", cellDates: true, cellNF: false, cellText: false });
          } catch (xlsxError) {
            console.error("[Import Upload] XLSX.read error:", xlsxError);
            return jsonUtf8({ error: "ملف غير صالح: تعذر قراءة الملف. تأكد من أن الملف بصيغة Excel أو CSV سليمة." }, { status: 400 });
          }

          const firstSheetName = wb.SheetNames[0];

          if (!firstSheetName) {
            return jsonUtf8({ error: "ملف Excel لا يحتوي على أي ورقة عمل." }, { status: 400 });
          }

          const ws = wb.Sheets[firstSheetName];

          let headerMatrix: (string | number | null)[][];
          try {
            headerMatrix = XLSX.utils.sheet_to_json<(string | number | null)[]>(ws, {
              header: 1,
              defval: "",
              blankrows: false
            });

            headers = (headerMatrix[0] ?? [])
              .map((val) => String(val ?? "").trim())
              .filter(Boolean);
          } catch (headerError) {
            console.error("[Import Upload] Header extraction error:", headerError);
            return jsonUtf8({ error: "ملف غير صالح: تعذر استخراج رؤوس الأعمدة من الصف الأول." }, { status: 400 });
          }

          if (headers.length === 0) {
            return jsonUtf8({ error: "تعذر العثور على أعمدة واضحة في الصف الأول. تأكد من وجود صف العناوين في الصف الأول." }, { status: 400 });
          }

          try {
            rows = XLSX.utils
              .sheet_to_json<Record<string, any>>(ws, {
                defval: "",
                raw: false,
                blankrows: false
              })
              .map((row) => {
                const normalized: Record<string, string> = {};
                headers.forEach((h) => {
                  const val = row[h];
                  normalized[h] = val === null || val === undefined ? "" : String(val).trim();
                });
                return normalized;
              })
              .filter((row) => Object.values(row).some((val) => val.trim().length > 0));
          } catch (rowError) {
            console.error("[Import Upload] Row extraction error:", rowError);
            return jsonUtf8({ error: "ملف غير صالح: تعذر قراءة بيانات الصفوف من ورقة العمل." }, { status: 400 });
          }
        }
      } catch (outerFileErr) {
        console.error("[Import Upload] Buffer extraction error:", outerFileErr);
        return jsonUtf8({ error: "تعذر قراءة بيانات الملف من الذاكرة مؤقتاً." }, { status: 400 });
      }

      if (rows.length === 0) {
        return jsonUtf8({ error: "لا توجد صفوف بيانات قابلة للمعالجة داخل الملف." }, { status: 400 });
      }

      return jsonUtf8({ headers, rows });
    }

    // Action 2: Validate (Dry Run)
    if (action === "validate") {
      const body = await request.json();
      const rows = Array.isArray(body.rows) ? body.rows : [];
      const mapping = body.mapping ?? {};

      if (rows.length === 0) {
        return jsonUtf8({ error: "لا توجد صفوف صالحة للمعاينة." }, { status: 400 });
      }

      let preview;
      if (module === "patients") {
        preview = await buildPatientImportPreview({ rows, mapping });
      } else if (module === "medicines") {
        preview = await buildMedicineImportPreview({ rows, mapping });
      } else if (module === "prisoners") {
        preview = await buildPrisonerImportPreview({ rows, mapping });
      }

      return jsonUtf8(preview);
    }

    // Action 3: Execute (Chunked Commit to DB)
    if (action === "execute") {
      const body = await request.json();
      const rows = Array.isArray(body.rows) ? body.rows : [];
      const mapping = body.mapping ?? {};
      const skipDuplicates = body.skipDuplicates !== false;

      if (rows.length === 0) {
        return jsonUtf8({ error: "لا توجد صفوف جاهزة للاعتماد." }, { status: 400 });
      }

      // Generate preview to do dry-run filtering and duplicate detection
      let preview;
      if (module === "patients") {
        preview = await buildPatientImportPreview({ rows, mapping });
      } else if (module === "medicines") {
        preview = await buildMedicineImportPreview({ rows, mapping });
      } else if (module === "prisoners") {
        preview = await buildPrisonerImportPreview({ rows, mapping });
      }

      if (!preview) {
        return jsonUtf8({ error: "تعذر توليد المعاينة للاستيراد." }, { status: 500 });
      }

      // Create tracking ImportBatch record
      const batch = await prisma.importBatch.create({
        data: {
          moduleName: module,
          totalRecords: preview.summary.totalRows,
          status: "running",
          importedById: domainAccess.id
        }
      });

      const result = {
        target: module,
        batchId: batch.id,
        totalRows: preview.summary.totalRows,
        importedRows: 0,
        skippedRows: 0,
        failedRows: 0,
        duplicateRows: preview.summary.duplicateRows,
        errors: [] as { rowNumber: number; message: string }[]
      };

      const validRows = preview.rows.filter((row) => row.status === "valid");
      const duplicateRows = preview.rows.filter((row) => row.status === "duplicate");
      const invalidRows = preview.rows.filter((row) => row.status === "invalid");

      // Handle invalid rows
      for (const row of invalidRows) {
        result.failedRows += 1;
        result.errors.push({
          rowNumber: row.rowNumber,
          message: row.errors.join(" | ")
        });
      }

      // Handle duplicate rows
      for (const row of duplicateRows) {
        result.skippedRows += 1;
        if (!skipDuplicates) {
          result.errors.push({
            rowNumber: row.rowNumber,
            message: "تم تخطي الصف لأنه يحتوي على تكرار محتمل."
          });
        }
      }

      // Process valid rows in chunks
      for (let i = 0; i < validRows.length; i += CHUNK_SIZE) {
        const chunk = validRows.slice(i, i + CHUNK_SIZE);

        for (const row of chunk) {
          try {
            const mapped = row.mapped as any;
            if (module === "patients") {
              await prisma.patient.create({
                data: {
                  fullName: mapped.fullName,
                  phone: mapped.phone,
                  age: mapped.age,
                  gender: mapped.gender,
                  city: mapped.city,
                  notes: mapped.notes,
                  createdById: domainAccess.id,
                  importBatchId: batch.id,
                  ...(mapped.createdAt ? { createdAt: new Date(mapped.createdAt) } : {})
                }
              });
            } else if (module === "medicines") {
              await prisma.medicine.create({
                data: {
                  name: mapped.name,
                  category: mapped.category,
                  unit: mapped.unit,
                  defaultPrice: mapped.defaultPrice,
                  stockQuantity: mapped.stockQuantity,
                  minStockAlert: mapped.minStockAlert,
                  supplier: mapped.supplier,
                  notes: mapped.notes,
                  importBatchId: batch.id
                }
              });
            } else if (module === "prisoners") {
              await prisma.prisoner.create({
                data: {
                  name: mapped.name,
                  prisonerNumber: mapped.prisonerNumber,
                  prisonName: mapped.prisonName,
                  prisonCity: mapped.prisonCity,
                  authority: mapped.authority,
                  treatmentReason: mapped.treatmentReason,
                  hospital: mapped.hospital,
                  diagnosis: mapped.diagnosis,
                  approvedType: mapped.approvedType,
                  approvedAmount: mapped.approvedAmount,
                  usedAmount: mapped.usedAmount,
                  notes: mapped.notes,
                  importBatchId: batch.id
                }
              });
            }
            result.importedRows += 1;
          } catch (rowError) {
            result.failedRows += 1;
            result.errors.push({
              rowNumber: row.rowNumber,
              message: rowError instanceof Error ? rowError.message : "خطأ أثناء الحفظ في قاعدة البيانات."
            });
          }
        }
      }

      // Finalize batch tracking status
      const batchStatus = result.failedRows === 0 ? "completed" : "completed_with_errors";
      await prisma.importBatch.update({
        where: { id: batch.id },
        data: {
          successCount: result.importedRows,
          failedCount: result.failedRows,
          skippedCount: result.skippedRows,
          status: batchStatus
        }
      });

      // Audit Log
      try {
        const arNames: Record<string, string> = {
          patients: "المرضى",
          medicines: "الأدوية",
          prisoners: "النزلاء"
        };
        await createAuditLog({
          actor: { id: domainAccess.id, name: domainAccess.name, role: domainAccess.role },
          action: "IMPORT_EXECUTE",
          module: module,
          entityType: "ImportBatch",
          entityId: batch.id,
          details: `استيراد ملف ${arNames[module] || module} بنجاح: تم حفظ ${result.importedRows} من أصل ${result.totalRows} صفوف (رقم الدفعة #${batch.id})`
        });
      } catch (e) {
        // Ignored non-fatal error
      }

      return jsonUtf8(result);
    }

    return jsonUtf8({ error: "الإجراء غير صالح." }, { status: 400 });
  } catch (error) {
    console.error("[Import API] Unhandled error in action handler:", error);
    return jsonUtf8(
      { error: error instanceof Error ? error.message : "حدث خطأ في الخادم أثناء معالجة الطلب." },
      { status: 500 }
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

async function parseDocx(buffer: ArrayBuffer) {
  const zip = await JSZip.loadAsync(buffer);
  const documentXml = await zip.file("word/document.xml")?.async("string");
  if (!documentXml) {
    throw new Error("ملف Word غير صالح: لا يحتوي على ملف XML الرئيسي الخاص بمحتوى المستند.");
  }

  const tables: string[][] = [];
  const tblRegex = /<w:tbl[\s\S]*?>([\s\S]*?)<\/w:tbl>/g;
  const trRegex = /<w:tr[\s\S]*?>([\s\S]*?)<\/w:tr>/g;
  const tcRegex = /<w:tc[\s\S]*?>([\s\S]*?)<\/w:tc>/g;
  const tRegex = /<w:t[\s\S]*?>(.*?)<\/w:t>/g;

  let tblMatch;
  while ((tblMatch = tblRegex.exec(documentXml)) !== null) {
    const tblContent = tblMatch[1];
    let trMatch;
    // Reset regex index because of state persistence in exec loops
    trRegex.lastIndex = 0;
    while ((trMatch = trRegex.exec(tblContent)) !== null) {
      const trContent = trMatch[1];
      const rowCells: string[] = [];
      let tcMatch;
      tcRegex.lastIndex = 0;
      while ((tcMatch = tcRegex.exec(trContent)) !== null) {
        const tcContent = tcMatch[1];
        let cellText = "";
        let tMatch;
        tRegex.lastIndex = 0;
        while ((tMatch = tRegex.exec(tcContent)) !== null) {
          cellText += tMatch[1];
        }
        rowCells.push(cellText.trim());
      }
      if (rowCells.length > 0) {
        tables.push(rowCells);
      }
    }
  }

  if (tables.length > 0) {
    const headers = tables[0];
    const rows = tables.slice(1).map((row) => {
      const normalized: Record<string, string> = {};
      headers.forEach((h, idx) => {
        normalized[h] = row[idx] ?? "";
      });
      return normalized;
    });
    return { headers, rows };
  }

  // Fallback to paragraph parsing
  const paragraphs: string[] = [];
  const pRegex = /<w:p[\s\S]*?>([\s\S]*?)<\/w:p>/g;
  let pMatch;
  while ((pMatch = pRegex.exec(documentXml)) !== null) {
    const pContent = pMatch[1];
    let paraText = "";
    let tMatch;
    const tRegexLocal = /<w:t[\s\S]*?>(.*?)<\/w:t>/g;
    while ((tMatch = tRegexLocal.exec(pContent)) !== null) {
      paraText += tMatch[1];
    }
    const trimmed = paraText.trim();
    if (trimmed) {
      paragraphs.push(trimmed);
    }
  }

  if (paragraphs.length > 0) {
    const firstLine = paragraphs[0];
    const separator = firstLine.includes(",") ? "," : firstLine.includes("\t") ? "\t" : "|";
    const headers = firstLine.split(separator).map((h) => h.trim()).filter(Boolean);

    if (headers.length > 0) {
      const rows = paragraphs.slice(1).map((line) => {
        const parts = line.split(separator).map((p) => p.trim());
        const normalized: Record<string, string> = {};
        headers.forEach((h, idx) => {
          normalized[h] = parts[idx] ?? "";
        });
        return normalized;
      });
      return { headers, rows };
    }
  }

  throw new Error("تعذر العثور على أي جداول بيانات أو نصوص منسقة (مفصولة بفواصل) داخل ملف Word.");
}

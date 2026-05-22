import { prisma } from "@/lib/prisma";
import { normalizeArabicName } from "@/lib/patient-import-config";

export type PrisonerImportField =
  | "name"
  | "prisonerNumber"
  | "prisonName"
  | "prisonCity"
  | "authority"
  | "treatmentReason"
  | "hospital"
  | "diagnosis"
  | "approvedType"
  | "approvedAmount"
  | "usedAmount"
  | "notes";

export type PrisonerImportMapping = Partial<Record<PrisonerImportField, string>>;

export type PrisonerImportDraft = {
  name: string;
  prisonerNumber: string;
  prisonName: string;
  prisonCity: string;
  authority: string;
  treatmentReason: string;
  hospital: string;
  diagnosis: string;
  approvedType: string;
  approvedAmount: number;
  usedAmount: number;
  notes: string;
};

export type PrisonerImportFieldMeta = {
  key: PrisonerImportField;
  label: string;
  required?: boolean;
  aliases: string[];
  description: string;
};

export const PRISONER_IMPORT_FIELDS: PrisonerImportFieldMeta[] = [
  {
    key: "name",
    label: "الاسم الكامل",
    required: true,
    aliases: ["الاسم", "الاسم الكامل", "اسم السجين", "اسم النزيل", "name", "prisoner name", "full name"],
    description: "الاسم الكامل للنزيل. مطلوب."
  },
  {
    key: "prisonerNumber",
    label: "رقم السجين",
    aliases: ["رقم السجين", "رقم النزيل", "الرقم", "id number", "prisoner number", "prisoner id"],
    description: "رقم الهوية أو الرقم العسكري/الأمني للنزيل."
  },
  {
    key: "prisonName",
    label: "السجن",
    required: true,
    aliases: ["السجن", "اسم السجن", "المعتقل", "prison", "prison name", "jail"],
    description: "السجن أو مركز الاحتجاز المتواجد فيه."
  },
  {
    key: "prisonCity",
    label: "مدينة السجن",
    required: true,
    aliases: ["مدينة السجن", "المحافظة", "المدينة", "prison city", "city"],
    description: "المدينة أو المحافظة التي يقع فيها السجن."
  },
  {
    key: "authority",
    label: "جهة الاعتقال",
    required: true,
    aliases: ["جهة الاعتقال", "الجهة", "السلطة", "authority", "agency"],
    description: "الجهة القضائية أو الأمنية المختصة بالنزيل."
  },
  {
    key: "treatmentReason",
    label: "سبب المعاملة",
    aliases: ["سبب المعاملة", "السبب", "سبب الدخول", "reason", "treatment reason"],
    description: "السبب الرئيسي لطلب الفحص أو الرعاية الصحية."
  },
  {
    key: "hospital",
    label: "المستشفى",
    required: true,
    aliases: ["المستشفى", "اسم المستشفى", "hospital", "hospital name", "clinic"],
    description: "المستشفى أو المركز الصحي المعتمد لتقديم العلاج."
  },
  {
    key: "diagnosis",
    label: "التشخيص",
    required: true,
    aliases: ["التشخيص", "الحالة الصحية", "التشخيص الطبي", "diagnosis", "condition", "disease"],
    description: "التشخيص الطبي المعتمد للنزيل."
  },
  {
    key: "approvedType",
    label: "نوع الاعتماد",
    required: true,
    aliases: ["نوع الاعتماد", "الاعتماد", "الخدمة المعتمدة", "approved type", "type"],
    description: "نوع العلاج المعتمد (مثال: فحوصات، عملية جراحية، أدوية)."
  },
  {
    key: "approvedAmount",
    label: "المبلغ المعتمد",
    aliases: ["المبلغ المعتمد", "المبلغ", "الميزانية المعتمدة", "approved amount", "budget"],
    description: "إجمالي المبلغ المالي المعتمد للمعالجة."
  },
  {
    key: "usedAmount",
    label: "المبلغ المستخدم",
    aliases: ["المبلغ المستخدم", "المصروف", "المبلغ المستهلك", "used amount", "spent"],
    description: "المبلغ المالي الذي تم صرفه واستخدامه فعليًا."
  },
  {
    key: "notes",
    label: "الملاحظات",
    aliases: ["الملاحظات", "ملاحظات", "تفاصيل", "notes", "remarks"],
    description: "أي ملاحظات إضافية."
  }
];

function normalizeCell(value: string | null | undefined) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return text || "";
}

function normalizeDigits(value: string | null | undefined) {
  return String(value ?? "").replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function parseOptionalNumber(value: string, label: string, defaultValue = 0) {
  const trimmed = normalizeCell(value);
  if (!trimmed) return { value: defaultValue, error: null };

  const normalized = normalizeDigits(trimmed).replace(/,/g, "");
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return { value: defaultValue, error: `قيمة ${label} غير رقمية.` };
  }

  return { value: parsed, error: null };
}

export function suggestPrisonerImportMapping(headers: string[]) {
  const mapping: PrisonerImportMapping = {};
  const usedHeaders = new Set<string>();

  for (const field of PRISONER_IMPORT_FIELDS) {
    const rankedHeaders = headers
      .map((header) => {
        const normalizedHeader = normalizeArabicName(header);
        let bestScore = 0;
        for (const alias of field.aliases) {
          const normalizedAlias = normalizeArabicName(alias);
          if (!normalizedAlias) continue;
          if (normalizedHeader === normalizedAlias) {
            bestScore = 100;
          } else if (normalizedHeader.includes(normalizedAlias) || normalizedAlias.includes(normalizedHeader)) {
            bestScore = 80;
          }
        }
        return { header, score: bestScore };
      })
      .filter((item) => item.score >= 45)
      .sort((left, right) => right.score - left.score);

    const bestMatch = rankedHeaders.find((item) => !usedHeaders.has(item.header));
    if (bestMatch) {
      mapping[field.key] = bestMatch.header;
      usedHeaders.add(bestMatch.header);
    }
  }

  return mapping;
}

export async function buildPrisonerImportPreview({
  rows,
  mapping
}: {
  rows: Record<string, string>[];
  mapping: PrisonerImportMapping;
}) {
  const previewRows = [];
  const names = Array.from(new Set(rows.map(r => normalizeCell(r[mapping.name ?? ""])).filter(Boolean)));

  // Fetch existing prisoners by name to check for duplicates
  const existingPrisoners = names.length > 0 ? await prisma.prisoner.findMany({
    where: {
      name: { in: names, mode: "insensitive" }
    },
    select: { id: true, name: true }
  }) : [];

  const seenNames = new Map<string, number>();

  for (let idx = 0; idx < rows.length; idx++) {
    const source = rows[idx];
    const rowNumber = idx + 2;
    const errors: string[] = [];
    const duplicates = [];

    // Required fields check
    const rawName = normalizeCell(source[mapping.name ?? ""]);
    if (!mapping.name) {
      errors.push("يجب ربط عمود اسم السجين.");
    } else if (!rawName) {
      errors.push("اسم السجين مطلوب.");
    }

    const rawPrison = normalizeCell(source[mapping.prisonName ?? ""]);
    if (!mapping.prisonName) {
      errors.push("يجب ربط عمود السجن.");
    } else if (!rawPrison) {
      errors.push("حقل السجن مطلوب.");
    }

    const rawCity = normalizeCell(source[mapping.prisonCity ?? ""]);
    if (!mapping.prisonCity) {
      errors.push("يجب ربط عمود مدينة السجن.");
    } else if (!rawCity) {
      errors.push("حقل مدينة السجن مطلوب.");
    }

    const rawAuth = normalizeCell(source[mapping.authority ?? ""]);
    if (!mapping.authority) {
      errors.push("يجب ربط عمود جهة الاعتقال.");
    } else if (!rawAuth) {
      errors.push("حقل جهة الاعتقال مطلوب.");
    }

    const rawHosp = normalizeCell(source[mapping.hospital ?? ""]);
    if (!mapping.hospital) {
      errors.push("يجب ربط عمود المستشفى.");
    } else if (!rawHosp) {
      errors.push("حقل المستشفى مطلوب.");
    }

    const rawDiag = normalizeCell(source[mapping.diagnosis ?? ""]);
    if (!mapping.diagnosis) {
      errors.push("يجب ربط عمود التشخيص الطبي.");
    } else if (!rawDiag) {
      errors.push("حقل التشخيص الطبي مطلوب.");
    }

    const rawAppType = normalizeCell(source[mapping.approvedType ?? ""]);
    if (!mapping.approvedType) {
      errors.push("يجب ربط عمود نوع الاعتماد.");
    } else if (!rawAppType) {
      errors.push("حقل نوع الاعتماد مطلوب.");
    }

    const appAmtParse = parseOptionalNumber(source[mapping.approvedAmount ?? ""] ?? "", "المبلغ المعتمد", 0);
    if (appAmtParse.error) errors.push(appAmtParse.error);

    const usedAmtParse = parseOptionalNumber(source[mapping.usedAmount ?? ""] ?? "", "المبلغ المستخدم", 0);
    if (usedAmtParse.error) errors.push(usedAmtParse.error);

    const mapped: PrisonerImportDraft = {
      name: rawName,
      prisonerNumber: normalizeCell(source[mapping.prisonerNumber ?? ""]),
      prisonName: rawPrison,
      prisonCity: rawCity,
      authority: rawAuth,
      treatmentReason: normalizeCell(source[mapping.treatmentReason ?? ""]),
      hospital: rawHosp,
      diagnosis: rawDiag,
      approvedType: rawAppType,
      approvedAmount: appAmtParse.value,
      usedAmount: usedAmtParse.value,
      notes: normalizeCell(source[mapping.notes ?? ""])
    };

    if (errors.length === 0) {
      // Check database duplicates
      const dbMatch = existingPrisoners.find(p => p.name.toLowerCase() === rawName.toLowerCase());
      if (dbMatch) {
        duplicates.push({
          kind: "existing-name",
          message: `تحذير: هذا الاسم مسجل مسبقًا كنزيل برقم ${dbMatch.id}.`
        });
      }

      // Check file duplicates
      const seenRow = seenNames.get(rawName.toLowerCase());
      if (seenRow) {
        duplicates.push({
          kind: "file-name",
          message: `تحذير: الاسم متكرر في الملف. أول ظهور في الصف ${seenRow}.`
        });
      } else {
        seenNames.set(rawName.toLowerCase(), rowNumber);
      }
    }

    previewRows.push({
      rowNumber,
      source,
      mapped,
      errors,
      duplicates,
      status: errors.length > 0 ? "invalid" : duplicates.length > 0 ? "duplicate" : "valid"
    });
  }

  return {
    target: "prisoners",
    fields: PRISONER_IMPORT_FIELDS,
    rows: previewRows,
    summary: {
      totalRows: previewRows.length,
      validRows: previewRows.filter((row) => row.status === "valid").length,
      duplicateRows: previewRows.filter((row) => row.status === "duplicate").length,
      invalidRows: previewRows.filter((row) => row.status === "invalid").length
    }
  };
}

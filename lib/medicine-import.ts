import { prisma } from "@/lib/prisma";
import { normalizeArabicName } from "@/lib/patient-import-config";

export type MedicineImportField =
  | "name"
  | "category"
  | "unit"
  | "defaultPrice"
  | "stockQuantity"
  | "minStockAlert"
  | "supplier"
  | "notes";

export type MedicineImportMapping = Partial<Record<MedicineImportField, string>>;

export type MedicineImportDraft = {
  name: string;
  category: string | null;
  unit: string | null;
  defaultPrice: number;
  stockQuantity: number;
  minStockAlert: number;
  supplier: string | null;
  notes: string | null;
};

export type MedicineImportFieldMeta = {
  key: MedicineImportField;
  label: string;
  required?: boolean;
  aliases: string[];
  description: string;
};

export const MEDICINE_IMPORT_FIELDS: MedicineImportFieldMeta[] = [
  {
    key: "name",
    label: "اسم العلاج",
    required: true,
    aliases: ["اسم العلاج", "الاسم", "العلاج", "الدواء", "اسم الدواء", "medicine name", "name", "drug name"],
    description: "الاسم التجاري أو العلمي للعلاج. مطلوب."
  },
  {
    key: "category",
    label: "الفئة",
    aliases: ["الفئة", "التصنيف", "فئة العلاج", "category", "type", "class"],
    description: "تصنيف الدواء (مثال: مضاد حيوي، مسكن)."
  },
  {
    key: "unit",
    label: "الوحدة",
    aliases: ["الوحدة", "وحدة القياس", "عبوة", "شريط", "unit", "pack"],
    description: "الوحدة المستعملة للصرف (مثال: شريط، حبة، عبوة)."
  },
  {
    key: "defaultPrice",
    label: "السعر الافتراضي",
    aliases: ["السعر الافتراضي", "السعر", "سعر الصرف", "سعر البيع", "price", "cost"],
    description: "رقم اختياري. القيمة الافتراضية 0."
  },
  {
    key: "stockQuantity",
    label: "الكمية المتوفرة",
    aliases: ["الكمية المتوفرة", "الكمية", "المخزون", "stock", "quantity", "qty"],
    description: "الكمية الابتدائية في المخزن. رقم اختياري (الافتراضي 0)."
  },
  {
    key: "minStockAlert",
    label: "حد التنبيه",
    aliases: ["حد التنبيه", "الحد الأدنى", "تنبيه المخزون", "min stock", "alert qty"],
    description: "الحد الأدنى للمخزون لإطلاق تنبيه النقص (الافتراضي 10)."
  },
  {
    key: "supplier",
    label: "المورد",
    aliases: ["المورد", "supplier", "vendor", "company"],
    description: "الشركة الموردة للدواء."
  },
  {
    key: "notes",
    label: "الملاحظات",
    aliases: ["الملاحظات", "ملاحظات", "تفاصيل", "notes", "remarks"],
    description: "أي ملاحظات إضافية حول الدواء."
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

export function suggestMedicineImportMapping(headers: string[]) {
  const mapping: MedicineImportMapping = {};
  const usedHeaders = new Set<string>();

  for (const field of MEDICINE_IMPORT_FIELDS) {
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

export async function buildMedicineImportPreview({
  rows,
  mapping
}: {
  rows: Record<string, string>[];
  mapping: MedicineImportMapping;
}) {
  const previewRows = [];
  const names = Array.from(new Set(rows.map(r => normalizeCell(r[mapping.name ?? ""])).filter(Boolean)));

  // Fetch existing medicines by name to prevent duplicates
  const existingMedicines = names.length > 0 ? await prisma.medicine.findMany({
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

    const rawName = normalizeCell(source[mapping.name ?? ""]);
    if (!mapping.name) {
      errors.push("يجب ربط عمود اسم العلاج.");
    } else if (!rawName) {
      errors.push("اسم العلاج مطلوب.");
    }

    const priceParse = parseOptionalNumber(source[mapping.defaultPrice ?? ""] ?? "", "السعر الافتراضي", 0);
    if (priceParse.error) errors.push(priceParse.error);

    const stockParse = parseOptionalNumber(source[mapping.stockQuantity ?? ""] ?? "", "الكمية المتوفرة", 0);
    if (stockParse.error) errors.push(stockParse.error);

    const alertParse = parseOptionalNumber(source[mapping.minStockAlert ?? ""] ?? "", "حد التنبيه", 10);
    if (alertParse.error) errors.push(alertParse.error);

    const mapped: MedicineImportDraft = {
      name: rawName,
      category: normalizeCell(source[mapping.category ?? ""]) || null,
      unit: normalizeCell(source[mapping.unit ?? ""]) || null,
      defaultPrice: priceParse.value,
      stockQuantity: stockParse.value,
      minStockAlert: alertParse.value,
      supplier: normalizeCell(source[mapping.supplier ?? ""]) || null,
      notes: normalizeCell(source[mapping.notes ?? ""]) || null
    };

    if (errors.length === 0) {
      // Check database duplicates
      const dbMatch = existingMedicines.find(m => m.name.toLowerCase() === rawName.toLowerCase());
      if (dbMatch) {
        duplicates.push({
          kind: "existing-name",
          message: `تحذير: هذا العلاج مسجل مسبقًا برقم ${dbMatch.id}.`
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
    target: "medicines",
    fields: MEDICINE_IMPORT_FIELDS,
    rows: previewRows,
    summary: {
      totalRows: previewRows.length,
      validRows: previewRows.filter((row) => row.status === "valid").length,
      duplicateRows: previewRows.filter((row) => row.status === "duplicate").length,
      invalidRows: previewRows.filter((row) => row.status === "invalid").length
    }
  };
}

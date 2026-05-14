import { prisma } from "@/lib/prisma";
import { normalizeArabicName, PATIENT_IMPORT_FIELDS } from "@/lib/patient-import-config";
import type {
  ImportSourceRow,
  PatientImportDraft,
  PatientImportDuplicate,
  PatientImportMapping,
  PatientImportPreviewResponse,
  PatientImportPreviewRow,
} from "@/types/import";

type ExistingPatientCandidate = {
  id: number;
  fullName: string;
  phone: string | null;
};

type BuildPreviewOptions = {
  rows: ImportSourceRow[];
  mapping: PatientImportMapping;
};

type PreviewBuildResult = PatientImportPreviewResponse;

function normalizeCell(value: string | null | undefined) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return text || "";
}

function normalizeDigits(value: string | null | undefined) {
  return String(value ?? "").replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function normalizePhone(value: string | null | undefined) {
  const digits = normalizeDigits(value).replace(/[^\d+]/g, "").trim();
  return digits || "";
}

function normalizeGender(value: string | null | undefined) {
  const normalized = normalizeArabicName(value);
  if (!normalized) return null;

  if (["ذكر", "male", "m", "رجل"].includes(normalized)) {
    return "ذكر";
  }

  if (["انثى", "انثي", "female", "f", "امراه", "مراه"].includes(normalized)) {
    return "أنثى";
  }

  return normalizeCell(value);
}

function parseOptionalNumber(value: string, label: string) {
  const trimmed = normalizeCell(value);
  if (!trimmed) return { value: null, error: null };

  const normalized = normalizeDigits(trimmed).replace(/,/g, "");
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return { value: null, error: `قيمة ${label} غير رقمية.` };
  }

  return { value: parsed, error: null };
}

function parseOptionalDate(value: string) {
  const trimmed = normalizeCell(value);
  if (!trimmed) return { value: null, error: null };

  const normalized = normalizeDigits(trimmed);

  if (/^\d+(\.\d+)?$/.test(normalized)) {
    const serial = Number(normalized);
    if (Number.isFinite(serial) && serial > 20000 && serial < 70000) {
      const excelEpoch = new Date(Date.UTC(1899, 11, 30));
      excelEpoch.setUTCDate(excelEpoch.getUTCDate() + Math.floor(serial));
      return { value: excelEpoch.toISOString(), error: null };
    }
  }

  const standardized = normalized.replace(/[.]/g, "/").replace(/-/g, "/");
  const parts = standardized.split("/").map((part) => part.trim()).filter(Boolean);

  if (parts.length === 3) {
    let year = 0;
    let month = 0;
    let day = 0;

    if (parts[0].length === 4) {
      year = Number(parts[0]);
      month = Number(parts[1]);
      day = Number(parts[2]);
    } else if (parts[2].length === 4) {
      day = Number(parts[0]);
      month = Number(parts[1]);
      year = Number(parts[2]);
    }

    if (year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const parsed = new Date(Date.UTC(year, month - 1, day));
      if (!Number.isNaN(parsed.getTime())) {
        return { value: parsed.toISOString(), error: null };
      }
    }
  }

  const parsed = new Date(normalized);
  if (!Number.isNaN(parsed.getTime())) {
    return { value: parsed.toISOString(), error: null };
  }

  return { value: null, error: "تاريخ الإنشاء غير صالح. استخدم تاريخًا واضحًا مثل 2025/03/18 أو 18/03/2025." };
}

function mapRow(source: ImportSourceRow, mapping: PatientImportMapping): PatientImportDraft {
  const readField = (field: keyof PatientImportMapping) => {
    const column = mapping[field];
    return column ? normalizeCell(source[column]) : "";
  };

  const ageParse = parseOptionalNumber(readField("age"), "العمر");
  const createdAtParse = parseOptionalDate(readField("createdAt"));

  return {
    fullName: readField("fullName"),
    phone: normalizePhone(readField("phone")) || null,
    age: ageParse.value,
    gender: normalizeGender(readField("gender")),
    city: readField("city") || null,
    notes: readField("notes") || null,
    createdAt: createdAtParse.value,
  };
}

function validateMappedRow(source: ImportSourceRow, mapping: PatientImportMapping, draft: PatientImportDraft) {
  const errors: string[] = [];

  if (!mapping.fullName) {
    errors.push("يجب ربط عمود الاسم الكامل قبل إنشاء المعاينة.");
  } else if (!draft.fullName) {
    errors.push("الاسم الكامل مطلوب ولا يمكن استيراد الصف بدونه.");
  }

  if (mapping.age) {
    const ageParse = parseOptionalNumber(source[mapping.age] ?? "", "العمر");
    if (ageParse.error) {
      errors.push(ageParse.error);
    } else if (ageParse.value !== null && (ageParse.value < 0 || ageParse.value > 130)) {
      errors.push("العمر خارج النطاق المتوقع.");
    }
  }

  if (mapping.createdAt) {
    const createdAtParse = parseOptionalDate(source[mapping.createdAt] ?? "");
    if (createdAtParse.error) {
      errors.push(createdAtParse.error);
    }
  }

  return errors;
}

function buildNameCandidateClauses(names: string[]) {
  return names.flatMap((name) => {
    const normalized = normalizeArabicName(name);
    const tokens = normalized.split(" ").filter((token) => token.length >= 2);
    const primaryTokens = tokens.slice(0, 2);

    const clauses: Array<Record<string, unknown>> = [
      {
        fullName: {
          equals: name,
          mode: "insensitive" as const,
        },
      },
    ];

    if (primaryTokens.length > 0) {
      clauses.push({
        AND: primaryTokens.map((token) => ({
          fullName: {
            contains: token,
            mode: "insensitive" as const,
          },
        })),
      });
    }

    return clauses;
  });
}

async function fetchExistingCandidates(rows: PatientImportDraft[]) {
  const phones = Array.from(new Set(rows.map((row) => row.phone).filter((value): value is string => !!value)));
  const names = Array.from(new Set(rows.map((row) => row.fullName).filter(Boolean)));

  if (phones.length === 0 && names.length === 0) {
    return [] as ExistingPatientCandidate[];
  }

  return prisma.patient.findMany({
    where: {
      OR: [
        ...(phones.length ? [{ phone: { in: phones } }] : []),
        ...buildNameCandidateClauses(names),
      ],
    },
    select: {
      id: true,
      fullName: true,
      phone: true,
    },
    take: 250,
  });
}

function buildDuplicateWarnings(
  draft: PatientImportDraft,
  existingPatients: ExistingPatientCandidate[],
  seenPhones: Map<string, number>,
  seenNames: Map<string, number>,
  rowNumber: number,
) {
  const duplicates: PatientImportDuplicate[] = [];

  if (draft.phone) {
    const existingPhoneMatch = existingPatients.find((patient) => normalizePhone(patient.phone) === draft.phone);
    if (existingPhoneMatch) {
      duplicates.push({
        kind: "existing-phone",
        message: `تحذير: رقم الهاتف يطابق سجلًا موجودًا مسبقًا للمريض ${existingPhoneMatch.fullName} (رقم السجل ${existingPhoneMatch.id}).`,
        matchedPatientId: existingPhoneMatch.id,
        matchedPatientName: existingPhoneMatch.fullName,
      });
    }

    const seenPhoneRow = seenPhones.get(draft.phone);
    if (seenPhoneRow) {
      duplicates.push({
        kind: "file-phone",
        message: `تحذير: رقم الهاتف مكرر داخل ملف الاستيراد. أول ظهور كان في الصف ${seenPhoneRow}.`,
      });
    } else {
      seenPhones.set(draft.phone, rowNumber);
    }
  }

  const normalizedName = normalizeArabicName(draft.fullName);
  if (normalizedName) {
    const existingNameMatch = existingPatients.find(
      (patient) => normalizeArabicName(patient.fullName) === normalizedName,
    );
    if (existingNameMatch) {
      duplicates.push({
        kind: "existing-name",
        message: `تحذير: يوجد اسم مطابق أو قريب جدًا في النظام للمريض ${existingNameMatch.fullName} (رقم السجل ${existingNameMatch.id}).`,
        matchedPatientId: existingNameMatch.id,
        matchedPatientName: existingNameMatch.fullName,
      });
    }

    const seenNameRow = seenNames.get(normalizedName);
    if (seenNameRow) {
      duplicates.push({
        kind: "file-name",
        message: `تحذير: الاسم مكرر داخل ملف الاستيراد. أول ظهور كان في الصف ${seenNameRow}.`,
      });
    } else {
      seenNames.set(normalizedName, rowNumber);
    }
  }

  return duplicates;
}

export async function buildPatientImportPreview({
  rows,
  mapping,
}: BuildPreviewOptions): Promise<PreviewBuildResult> {
  const mappedRows = rows.map((source, index) => ({
    rowNumber: index + 2,
    source,
    mapped: mapRow(source, mapping),
  }));

  const existingPatients = await fetchExistingCandidates(mappedRows.map((row) => row.mapped));
  const seenPhones = new Map<string, number>();
  const seenNames = new Map<string, number>();

  const previewRows: PatientImportPreviewRow[] = mappedRows.map((row) => {
    const errors = validateMappedRow(row.source, mapping, row.mapped);
    const duplicates =
      errors.length === 0
        ? buildDuplicateWarnings(row.mapped, existingPatients, seenPhones, seenNames, row.rowNumber)
        : [];

    return {
      rowNumber: row.rowNumber,
      source: row.source,
      mapped: row.mapped,
      errors,
      duplicates,
      status: errors.length > 0 ? "invalid" : duplicates.length > 0 ? "duplicate" : "valid",
    };
  });

  return {
    target: "patients",
    fields: PATIENT_IMPORT_FIELDS,
    rows: previewRows,
    summary: {
      totalRows: previewRows.length,
      validRows: previewRows.filter((row) => row.status === "valid").length,
      duplicateRows: previewRows.filter((row) => row.status === "duplicate").length,
      invalidRows: previewRows.filter((row) => row.status === "invalid").length,
    },
  };
}

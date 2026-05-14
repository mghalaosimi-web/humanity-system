export type ImportTarget = "patients";

export type PatientImportField =
  | "fullName"
  | "phone"
  | "age"
  | "gender"
  | "city"
  | "notes"
  | "createdAt";

export type ImportSourceRow = Record<string, string>;

export type PatientImportMapping = Partial<Record<PatientImportField, string>>;

export type PatientImportDraft = {
  fullName: string;
  phone: string | null;
  age: number | null;
  gender: string | null;
  city: string | null;
  notes: string | null;
  createdAt: string | null;
};

export type PatientImportFieldMeta = {
  key: PatientImportField;
  label: string;
  required?: boolean;
  aliases: string[];
  description: string;
};

export type PatientImportDuplicate = {
  kind: "existing-phone" | "existing-name" | "file-phone" | "file-name";
  message: string;
  matchedPatientId?: number;
  matchedPatientName?: string;
};

export type PatientImportPreviewRow = {
  rowNumber: number;
  source: ImportSourceRow;
  mapped: PatientImportDraft;
  errors: string[];
  duplicates: PatientImportDuplicate[];
  status: "valid" | "duplicate" | "invalid";
};

export type PatientImportPreviewSummary = {
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  invalidRows: number;
};

export type PatientImportPreviewResponse = {
  target: ImportTarget;
  fields: PatientImportFieldMeta[];
  rows: PatientImportPreviewRow[];
  summary: PatientImportPreviewSummary;
};

export type PatientImportCommitResponse = {
  target: ImportTarget;
  totalRows: number;
  importedRows: number;
  skippedRows: number;
  failedRows: number;
  duplicateRows: number;
  errors: Array<{
    rowNumber: number;
    message: string;
  }>;
};

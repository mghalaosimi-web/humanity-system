export type ReferenceOptionType =
  | "hospital"
  | "doctor"
  | "disease"
  | "sponsor"
  | "caseType"
  | "service";

export type ReferenceOptionRecord = {
  id: number;
  type: ReferenceOptionType;
  name: string;
  active: boolean;
  metadata?: Record<string, unknown> | null;
};

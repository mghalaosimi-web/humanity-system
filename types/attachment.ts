export const ATTACHMENT_ENTITY_TYPES = ["case", "prisoner", "employee"] as const;

export type AttachmentEntityType = (typeof ATTACHMENT_ENTITY_TYPES)[number];

export const ATTACHMENT_FILE_KINDS = ["image", "pdf", "report", "other"] as const;

export type AttachmentFileKind = (typeof ATTACHMENT_FILE_KINDS)[number];

export interface AttachmentRecord {
  id: number;
  entityType: AttachmentEntityType;
  entityId: number;
  title: string;
  fileName: string;
  mimeType: string;
  fileKind: AttachmentFileKind;
  sizeBytes: number;
  contentUrl: string;
  createdAt: string;
}

export const ATTACHMENT_ENTITY_TYPES = ["case", "prisoner", "employee", "patient"] as const;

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
  originalName?: string | null;
  fileUrl?: string | null;
  fileType?: string | null;
  module?: string | null;
  entityName?: string | null;
  category?: string | null;
  notes?: string | null;
  isPrimary?: boolean;
  isDeleted?: boolean;
  uploadedById?: number | null;
  uploadedByName?: string | null;
  createdAt: string;
}

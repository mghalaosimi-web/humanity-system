import { APP_SECTIONS } from "@/types/auth";
import { z } from "zod";

const permissionSchema = z.object({
  module: z.enum(APP_SECTIONS),
  canRead: z.boolean(),
  canCreate: z.boolean(),
  canUpdate: z.boolean(),
  canDelete: z.boolean(),
  canApprove: z.boolean().optional().default(false),
  canExport: z.boolean().optional().default(false),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(3, "الاسم الكامل مطلوب."),
  username: z
    .string()
    .trim()
    .min(3, "اسم المستخدم مطلوب.")
    .max(50, "اسم المستخدم طويل جدًا.")
    .regex(/^[a-z0-9._-]+$/i, "اسم المستخدم يجب أن يحتوي على أحرف وأرقام فقط."),
  password: z.string().min(6, "كلمة المرور يجب أن تكون 6 أحرف على الأقل.").optional(),
  phone: z.string().trim().optional().or(z.literal("")),
  email: z.string().trim().email("البريد الإلكتروني غير صالح.").optional().or(z.literal("")),
  role: z.string().trim().min(2, "الدور مطلوب."),
  jobTitle: z.string().trim().optional(),
  branch: z.string().trim().optional(),
  department: z.string().trim().optional(),
  employmentStatus: z.string().trim().optional(),
  accountStatus: z.string().trim().optional(),
  phoneVerified: z.boolean().optional(),
  firstLoginCompleted: z.boolean().optional(),
  mustChangePassword: z.boolean().optional(),
  approvalNotes: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  profileImageUrl: z.string().trim().optional(),
  permissions: z.array(permissionSchema).optional(),
});

export const userUpdateSchema = userCreateSchema.partial().extend({
  id: z.number().optional(),
});

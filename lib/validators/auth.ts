import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(3, "اسم المستخدم مطلوب."),
  password: z.string().min(6, "كلمة المرور يجب أن تكون 6 أحرف على الأقل."),
});

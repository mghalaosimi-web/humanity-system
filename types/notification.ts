export type NotificationTone = "info" | "success" | "warning" | "danger";

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  tone: NotificationTone;
  createdAt: string;
  href?: string;
  source: "system" | "activity";
  status: "جديد" | "مقروء";
}

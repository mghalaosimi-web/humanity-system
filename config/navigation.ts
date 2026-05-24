import type { AppSection } from "@/types/auth";
import { SECTION_LABELS, SECTION_PATHS } from "@/lib/permissions";

export type NavIconName =
  | "home"
  | "users"
  | "shield"
  | "logs"
  | "prisoner"
  | "cases"
  | "stethoscope"
  | "pharmacy"
  | "boxes"
  | "finance"
  | "reports"
  | "settings"
  | "assistant";

export type NavigationItem = {
  section: AppSection;
  label: string;
  href: string;
  icon: NavIconName;
  shortLabel?: string;
};

export type NavigationGroup = {
  id: string;
  title: string;
  items: NavigationItem[];
};

export const sectionIcons: Record<AppSection, NavIconName> = {
  dashboard: "home",
  patients: "stethoscope",
  employees: "users",
  settings: "settings",
  activity: "logs",
  prisoners: "prisoner",
  cases: "cases",
  hospitalServices: "stethoscope",
  pharmacy: "pharmacy",
  supplies: "boxes",
  foodBaskets: "boxes",
  attachments: "boxes",
  finance: "finance",
  reports: "reports",
  chat: "users",
  ai: "assistant",
  workflow: "logs",
};

export const navigationGroups: NavigationGroup[] = [
  {
    id: "home",
    title: "الرئيسية",
    items: [
      {
        section: "dashboard",
        label: SECTION_LABELS.dashboard,
        href: SECTION_PATHS.dashboard,
        icon: sectionIcons.dashboard,
        shortLabel: "الرئيسية",
      },
    ],
  },
  {
    id: "patients",
    title: "الرعاية الطبية",
    items: [
      {
        section: "patients",
        label: "المرضى",
        href: SECTION_PATHS.patients,
        icon: sectionIcons.patients,
        shortLabel: "المرضى",
      },
      {
        section: "hospitalServices",
        label: "الخدمات الطبية",
        href: "/services",
        icon: sectionIcons.hospitalServices,
        shortLabel: "الخدمات",
      },
      {
        section: "pharmacy",
        label: "الصيدلية",
        href: "/patients/pharmacy",
        icon: sectionIcons.pharmacy,
        shortLabel: "الصيدلية",
      },
      {
        section: "supplies",
        label: "المستلزمات",
        href: SECTION_PATHS.supplies,
        icon: sectionIcons.supplies,
        shortLabel: "المستلزمات",
      },
    ],
  },
  {
    id: "prisoners",
    title: "وحدة السجناء",
    items: [
      {
        section: "prisoners",
        label: "السجناء",
        href: SECTION_PATHS.prisoners,
        icon: sectionIcons.prisoners,
        shortLabel: "السجناء",
      },
    ],
  },
  {
    id: "finance",
    title: "المالية والتقارير",
    items: [
      {
        section: "finance",
        label: "المالية",
        href: SECTION_PATHS.finance,
        icon: sectionIcons.finance,
        shortLabel: "المالية",
      },
      {
        section: "reports",
        label: SECTION_LABELS.reports,
        href: SECTION_PATHS.reports,
        icon: sectionIcons.reports,
        shortLabel: "التقارير",
      },
      {
        section: "attachments",
        label: SECTION_LABELS.attachments,
        href: SECTION_PATHS.attachments,
        icon: sectionIcons.attachments,
        shortLabel: "المرفقات",
      },
      {
        section: "ai",
        label: SECTION_LABELS.ai,
        href: SECTION_PATHS.ai,
        icon: sectionIcons.ai,
        shortLabel: "المساعد",
      },
    ],
  },
  {
    id: "admin",
    title: "الإدارة",
    items: [
      {
        section: "employees",
        label: "المستخدمون",
        href: "/users",
        icon: sectionIcons.employees,
        shortLabel: "المستخدمون",
      },
      {
        section: "settings",
        label: "استيراد البيانات",
        href: "/settings/import",
        icon: "boxes",
        shortLabel: "الاستيراد",
      },
      {
        section: "settings",
        label: SECTION_LABELS.settings,
        href: SECTION_PATHS.settings,
        icon: sectionIcons.settings,
        shortLabel: "الإعدادات",
      },
      {
        section: "activity",
        label: "سجل النشاط",
        href: SECTION_PATHS.activity,
        icon: sectionIcons.activity,
        shortLabel: "النشاط",
      },
    ],
  },
  {
    id: "support",
    title: "برامج الدعم",
    items: [
      {
        section: "foodBaskets",
        label: SECTION_LABELS.foodBaskets,
        href: SECTION_PATHS.foodBaskets,
        icon: sectionIcons.foodBaskets,
        shortLabel: "السلال",
      },
    ],
  },
];

export const mobilePrimarySections: AppSection[] = ["dashboard", "patients", "prisoners", "finance", "reports"];

export function getPageTitle(pathname: string) {
  if (pathname === "/") return "لوحة التحكم";
  if (pathname.startsWith("/patients/pharmacy")) return "الصيدلية";
  if (pathname.startsWith("/patients/finance")) return "مالية المرضى";
  if (pathname.startsWith("/patients/new")) return "إضافة مريض";
  if (pathname.startsWith("/patients/")) return "ملف المريض";
  if (pathname.startsWith("/patients")) return "المرضى";
  if (pathname.startsWith("/cases/")) return "تفاصيل الحالة";
  if (pathname.startsWith("/cases")) return "الحالات";
  if (pathname.startsWith("/prisoners/")) return "تفاصيل السجين";
  if (pathname.startsWith("/prisoners")) return "السجناء";
  if (pathname.startsWith("/pharmacy")) return "الصيدلية";
  if (pathname.startsWith("/finance")) return "المالية";
  if (pathname.startsWith("/reports")) return "التقارير";
  if (pathname.startsWith("/users/")) return "تفاصيل المستخدم";
  if (pathname.startsWith("/users")) return "إدارة المستخدمين";
  if (pathname.startsWith("/employees")) return "الموظفون";
  if (pathname.startsWith("/settings/import")) return "استيراد البيانات";
  if (pathname.startsWith("/settings")) return "الإعدادات";
  if (pathname.startsWith("/hospital-services")) return "الخدمات الطبية";
  if (pathname.startsWith("/services")) return "الخدمات";
  if (pathname.startsWith("/food-baskets")) return "السلال الغذائية";
  if (pathname.startsWith("/supplies")) return "المستلزمات";
  if (pathname.startsWith("/activity")) return "المزيد";
  if (pathname.startsWith("/notifications")) return "الإشعارات";
  if (pathname.startsWith("/ai")) return "المساعد الذكي";
  if (pathname.startsWith("/account-status")) return "الحساب";
  if (pathname.startsWith("/onboarding")) return "التهيئة";
  if (pathname.startsWith("/login")) return "تسجيل الدخول";
  return "M.GH.AL ERP";
}

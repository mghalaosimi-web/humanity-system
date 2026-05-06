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
    id: "admin",
    title: "الإدارة",
    items: [
      {
        section: "employees",
        label: "المستخدمين",
        href: SECTION_PATHS.employees,
        icon: sectionIcons.employees,
        shortLabel: "المستخدمين",
      },
      {
        section: "settings",
        label: "الإعدادات",
        href: SECTION_PATHS.settings,
        icon: sectionIcons.settings,
        shortLabel: "الإعدادات",
      },
      {
        section: "activity",
        label: "السجلات",
        href: SECTION_PATHS.activity,
        icon: sectionIcons.activity,
        shortLabel: "السجلات",
      },
    ],
  },
  {
    id: "prisoners",
    title: "السجناء",
    items: [
      {
        section: "prisoners",
        label: "قائمة السجناء",
        href: SECTION_PATHS.prisoners,
        icon: sectionIcons.prisoners,
        shortLabel: "السجناء",
      },
      {
        section: "cases",
        label: "الحالات",
        href: SECTION_PATHS.cases,
        icon: sectionIcons.cases,
        shortLabel: "الحالات",
      },
    ],
  },
  {
    id: "clinical",
    title: "الخدمات العلاجية",
    items: [
      {
        section: "cases",
        label: "المرضى والحالات",
        href: "/patients",
        icon: sectionIcons.cases,
        shortLabel: "المرضى",
      },
      {
        section: "hospitalServices",
        label: "دليل الخدمات",
        href: "/services",
        icon: sectionIcons.hospitalServices,
        shortLabel: "الخدمات",
      },
      {
        section: "pharmacy",
        label: "صيدلية المرضى",
        href: "/patients/pharmacy",
        icon: sectionIcons.pharmacy,
        shortLabel: "الصيدلية (جديد)",
      },
      {
        section: "hospitalServices",
        label: "الخدمات الداخلية",
        href: SECTION_PATHS.hospitalServices,
        icon: sectionIcons.hospitalServices,
        shortLabel: "داخلي",
      },
      {
        section: "supplies",
        label: "المستلزمات",
        href: SECTION_PATHS.supplies,
        icon: sectionIcons.supplies,
        shortLabel: "المستلزمات",
      },
      {
        section: "pharmacy",
        label: "الصيدلية القديمة",
        href: SECTION_PATHS.pharmacy,
        icon: sectionIcons.pharmacy,
        shortLabel: "الصيدلية",
      },
    ],
  },
  {
    id: "food",
    title: "السلات",
    items: [
      {
        section: "foodBaskets",
        label: "السلات الغذائية",
        href: SECTION_PATHS.foodBaskets,
        icon: sectionIcons.foodBaskets,
        shortLabel: "السلات",
      },
    ],
  },
  {
    id: "finance",
    title: "المالية",
    items: [
      {
        section: "finance",
        label: "مالية النظام القديم",
        href: SECTION_PATHS.finance,
        icon: sectionIcons.finance,
        shortLabel: "المالية القديمة",
      },
      {
        section: "finance",
        label: "مالية الحالات (جديد)",
        href: "/patients/finance",
        icon: sectionIcons.finance,
        shortLabel: "مالية المرضى",
      },
      {
        section: "reports",
        label: "التقارير",
        href: SECTION_PATHS.reports,
        icon: sectionIcons.reports,
        shortLabel: "التقارير",
      },
      {
        section: "ai",
        label: "المساعد الذكي",
        href: SECTION_PATHS.ai,
        icon: sectionIcons.ai,
        shortLabel: "المساعد",
      },
    ],
  },
];

export const mobilePrimarySections: AppSection[] = [
  "dashboard",
  "pharmacy",
  "prisoners",
  "finance",
];

export function getPageTitle(pathname: string) {
  if (pathname === "/") return "لوحة التحكم";
  if (pathname.startsWith("/cases/")) return "تفاصيل الحالة";
  if (pathname.startsWith("/cases")) return "إدارة الحالات";
  if (pathname.startsWith("/prisoners")) return "إدارة السجناء";
  if (pathname.startsWith("/pharmacy")) return "الصيدلية";
  if (pathname.startsWith("/finance")) return "المالية";
  if (pathname.startsWith("/reports")) return "التقارير";
  if (pathname.startsWith("/employees")) return "الموظفون والحسابات";
  if (pathname.startsWith("/settings")) return "الإعدادات";
  if (pathname.startsWith("/hospital-services")) return "خدمات المستشفى";
  if (pathname.startsWith("/food-baskets")) return "السلات الغذائية";
  if (pathname.startsWith("/supplies")) return "المستلزمات الطبية";
  if (pathname.startsWith("/activity")) return "سجل النشاط";
  if (pathname.startsWith("/ai")) return "المساعد الذكي";
  if (pathname.startsWith("/account-status")) return "حالة الحساب";
  if (pathname.startsWith("/onboarding")) return "التهيئة الأولى";
  if (pathname.startsWith("/login")) return "تسجيل الدخول";
  return "نظام المؤسسة الإنسانية";
}

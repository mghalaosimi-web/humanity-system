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
    id: "patients",
    title: "المرضى والحالات الطبية",
    items: [
      {
        section: "patients",
        label: "المرضى والحالات الطبية",
        href: SECTION_PATHS.patients,
        icon: sectionIcons.patients,
        shortLabel: "المرضى",
      },
      {
        section: "hospitalServices",
        label: "تعريف الخدمات الطبية والأسعار",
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
    id: "food",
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

export const mobilePrimarySections: AppSection[] = [
  "dashboard",
  "patients",
  "prisoners",
  "finance",
  "reports",
];

export function getPageTitle(pathname: string) {
  if (pathname === "/") return "\u0644\u0648\u062d\u0629\u0020\u0627\u0644\u062a\u062d\u0643\u0645";
  if (pathname.startsWith("/patients/")) return "\u0645\u0644\u0641\u0020\u0627\u0644\u0645\u0631\u064a\u0636";
  if (pathname.startsWith("/patients")) return "\u0627\u0644\u0645\u0631\u0636\u0649\u0020\u0648\u0627\u0644\u062d\u0627\u0644\u0627\u062a\u0020\u0627\u0644\u0637\u0628\u064a\u0629";
  if (pathname.startsWith("/cases/")) return "\u062a\u0641\u0627\u0635\u064a\u0644\u0020\u0627\u0644\u062d\u0627\u0644\u0629";
  if (pathname.startsWith("/cases")) return "\u062a\u0642\u0627\u0631\u064a\u0631\u0020\u0627\u0644\u062d\u0627\u0644\u0627\u062a";
  if (pathname.startsWith("/prisoners/")) return "\u062a\u0641\u0627\u0635\u064a\u0644\u0020\u0627\u0644\u0633\u062c\u064a\u0646";
  if (pathname.startsWith("/prisoners")) return "\u0627\u0644\u0633\u062c\u0646\u0627\u0621";
  if (pathname.startsWith("/pharmacy")) return "\u0627\u0644\u0635\u064a\u062f\u0644\u064a\u0629";
  if (pathname.startsWith("/finance")) return "\u0627\u0644\u0645\u0627\u0644\u064a\u0629";
  if (pathname.startsWith("/reports")) return "\u0627\u0644\u062a\u0642\u0627\u0631\u064a\u0631";
  if (pathname.startsWith("/settings")) return "\u0627\u0644\u0625\u0639\u062f\u0627\u062f\u0627\u062a";
  if (pathname.startsWith("/hospital-services")) return "\u062a\u0639\u0631\u064a\u0641\u0020\u0627\u0644\u062e\u062f\u0645\u0627\u062a\u0020\u0627\u0644\u0637\u0628\u064a\u0629";
  if (pathname.startsWith("/services")) return "\u0627\u0644\u062e\u062f\u0645\u0627\u062a\u0020\u0627\u0644\u0637\u0628\u064a\u0629";
  if (pathname === "/") return "لوحة التحكم";
  if (pathname.startsWith("/patients/")) return "ملف المريض";
  if (pathname.startsWith("/patients")) return "المرضى والحالات الطبية";
  if (pathname.startsWith("/cases/")) return "تفاصيل الحالة";
  if (pathname.startsWith("/cases")) return "تقارير الحالات";
  if (pathname.startsWith("/prisoners/")) return "تفاصيل السجين";
  if (pathname.startsWith("/prisoners")) return "السجناء";
  if (pathname.startsWith("/pharmacy")) return "الصيدلية";
  if (pathname.startsWith("/finance")) return "المالية";
  if (pathname.startsWith("/reports")) return "التقارير";
  if (pathname.startsWith("/users/")) return "تفاصيل المستخدم";
  if (pathname.startsWith("/users")) return "إدارة المستخدمين والصلاحيات";
  if (pathname.startsWith("/employees")) return "المستخدمون";
  if (pathname.startsWith("/settings")) return "الإعدادات";
  if (pathname.startsWith("/hospital-services")) return "تعريف الخدمات الطبية";
  if (pathname.startsWith("/services")) return "تعريف الخدمات الطبية";
  if (pathname.startsWith("/food-baskets")) return "السلال الغذائية";
  if (pathname.startsWith("/supplies")) return "المستلزمات الطبية";
  if (pathname.startsWith("/activity")) return "سجل النشاط";
  if (pathname.startsWith("/notifications")) return "الإشعارات";
  if (pathname.startsWith("/ai")) return "المساعد الذكي";
  if (pathname.startsWith("/account-status")) return "حالة الحساب";
  if (pathname.startsWith("/onboarding")) return "التهيئة الأولى";
  if (pathname.startsWith("/login")) return "تسجيل الدخول";
  return "M.GH.AL ERP";
}

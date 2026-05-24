import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import * as XLSX from "xlsx";

export const runtime = "nodejs";

const TEMPLATE_HEADERS: Record<string, string[]> = {
  patients: [
    "الاسم الكامل",
    "الهاتف",
    "العمر",
    "الجنس",
    "المدينة",
    "الملاحظات",
    "تاريخ التسجيل"
  ],
  medicines: [
    "اسم العلاج",
    "الفئة",
    "الوحدة",
    "السعر الافتراضي",
    "الكمية المتوفرة",
    "حد التنبيه",
    "تاريخ الانتهاء",
    "المورد",
    "ملاحظات"
  ],
  prisoners: [
    "الاسم الكامل",
    "رقم السجين",
    "السجن",
    "مدينة السجن",
    "جهة الاعتقال",
    "سبب المعاملة",
    "المستشفى",
    "التشخيص",
    "نوع الاعتماد",
    "المبلغ المعتمد",
    "المبلغ المستخدم",
    "ملاحظات"
  ]
};

const TEMPLATE_SAMPLE_ROWS: Record<string, Record<string, string | number>[]> = {
  patients: [
    {
      "الاسم الكامل": "محمد علي أحمد",
      "الهاتف": "777123456",
      "العمر": 34,
      "الجنس": "ذكر",
      "المدينة": "صنعاء",
      "الملاحظات": "يحتاج مراجعة دورية للعيادة الخارجية",
      "تاريخ التسجيل": "2026/05/22"
    }
  ],
  medicines: [
    {
      "اسم العلاج": "أموكسيسيلين 500 ملج",
      "الفئة": "مضاد حيوي",
      "الوحدة": "شريط",
      "السعر الافتراضي": 1500,
      "الكمية المتوفرة": 100,
      "حد التنبيه": 10,
      "تاريخ الانتهاء": "2027/12/31",
      "المورد": "الشركة اليمنية لصناعة الأدوية",
      "ملاحظات": "يحفظ في درجة حرارة أقل من 25 مئوية"
    }
  ],
  prisoners: [
    {
      "الاسم الكامل": "خالد أحمد حسين",
      "رقم السجين": "PR-2026-09",
      "السجن": "السجن المركزي",
      "مدينة السجن": "صنعاء",
      "جهة الاعتقال": "النيابة العامة",
      "سبب المعاملة": "فحص طبي دوري",
      "المستشفى": "مستشفى الثورة",
      "التشخيص": "مرض السكري وضغط الدم",
      "نوع الاعتماد": "عملية جراحية",
      "المبلغ المعتمد": 300000,
      "المبلغ المستخدم": 250000,
      "ملاحظات": "تمت العملية بنجاح وبانتظار المتابعة"
    }
  ]
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ module: string }> }
) {
  try {
  const settingsAccess = await requireApiAccess(request, "settings", "read").catch(() => null);
  if (settingsAccess instanceof NextResponse) {
    return settingsAccess;
  }
  const { module } = await params;
  const headers = TEMPLATE_HEADERS[module];
  const sampleRows = TEMPLATE_SAMPLE_ROWS[module];
  if (!headers) {
    return NextResponse.json({ error: "اسم الوحدة غير صالح." }, { status: 400 });
  }
  try {
    // Create new workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sampleRows, { header: headers });

    // Auto-adjust column widths for premium aesthetics
    const wscols = headers.map(h => ({
      wch: Math.max(h.length * 2.5, 15)
    }));
    ws["!cols"] = wscols;

    XLSX.utils.book_append_sheet(wb, ws, "قالب الاستيراد");

    // Write file to buffer
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    const arNames: Record<string, string> = {
      patients: "المرضى",
      medicines: "الأدوية",
      prisoners: "النزلاء"
    };

    const fileName = `import_template_${module}_${Date.now()}.xlsx`;
    const encodedFileName = encodeURIComponent(`قالب_استيراد_${arNames[module] || module}.xlsx`);

    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Disposition": `attachment; filename*=UTF-8''${encodedFileName}`,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Cache-Control": "no-cache"
      }
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "تعذر توليد قالب Excel." },
      { status: 500 }
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

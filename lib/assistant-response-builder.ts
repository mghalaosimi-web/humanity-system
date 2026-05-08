import { prisma } from "@/lib/prisma";
import { AuthSession, USER_ROLES } from "@/types/auth";
import { ParsedQuery } from "./assistant-query-parser";
import { canUserPerform } from "./permissions";

export interface AssistantResponse {
  summary: string;
  numbers: { label: string; value: string | number }[];
  details: string;
  warnings: string[];
  relatedLinks: { title: string; url: string }[];
}

export async function buildAssistantResponse(parsed: ParsedQuery, user: AuthSession): Promise<AssistantResponse> {
  const isManager = user.role === USER_ROLES[1] || user.role === USER_ROLES[0] || user.role === USER_ROLES[2];

  const res: AssistantResponse = {
    summary: "لم أتمكن من العثور على إجابة دقيقة لسؤالك.",
    numbers: [],
    details: "",
    warnings: [],
    relatedLinks: []
  };

  switch (parsed.intent) {
    case "patient_status": {
      if (!isManager && !canUserPerform(user as any, "cases", "read")) {
        throw new Error("عذراً، ليس لديك صلاحية للاطلاع على بيانات المرضى.");
      }
      
      const pName = parsed.entities.patientName || parsed.original;
      const patients = await prisma.patient.findMany({
        where: { fullName: { contains: pName, mode: "insensitive" } },
        take: 3,
        include: { cases: { select: { id: true, hospital: true, disease: { select: { name: true } } } } }
      });

      if (patients.length === 0) {
        res.summary = `لم أجد أي مريض باسم مشابه لـ "${pName}".`;
        return res;
      }

      const p = patients[0];
      res.summary = `وجدت المريض ${p.fullName}. لديه ${p.cases.length} حالة/حالات طبية مسجلة.`;
      res.details = `رقم الهاتف: ${p.phone || 'غير مسجل'}. المحافظة: ${p.city || 'غير مسجل'}.`;
      
      p.cases.forEach((c: any) => {
        res.relatedLinks.push({ title: `حالة #${c.id} - ${c.disease?.name || "غير محدد"}`, url: `/patients/${p.id}` });
      });

      break;
    }

    case "case_cost": 
    case "case_remaining": {
      if (!isManager && !canUserPerform(user as any, "finance", "read")) {
        throw new Error("عذراً، ليس لديك صلاحية للاطلاع على السجلات المالية.");
      }

      const cNumber = parsed.entities.caseNumber;
      if (!cNumber) {
        res.summary = "يرجى تزويدي برقم الحالة بالضبط للبحث عن التكلفة.";
        return res;
      }

      const caseRecord = await prisma.case.findFirst({
        where: { caseNumber: { contains: cNumber, mode: "insensitive" } },
        include: { 
          approvals: true,
          expenses: true,

        }
      });

      if (!caseRecord) {
        res.summary = `لم أجد حالة تحمل الرقم "${cNumber}".`;
        return res;
      }

      const totalApproved = caseRecord.approvals.reduce((acc: number, curr: any) => acc + Number(curr.amount || 0), 0);
      const totalSpent = caseRecord.expenses.reduce((acc: number, curr: any) => acc + Number(curr.amount || 0), 0);
      const remaining = totalApproved - totalSpent;

      res.summary = `ملخص التكلفة للحالة رقم ${caseRecord.caseNumber} (المريض: ${caseRecord.name || 'غير معروف'}):`;
      res.numbers = [
        { label: "إجمالي الاعتمادات", value: totalApproved },
        { label: "إجمالي المصروفات", value: totalSpent },
        { label: "المتبقي", value: remaining }
      ];

      res.relatedLinks.push({ title: `عرض ملف الحالة ${caseRecord.caseNumber}`, url: `/cases/${caseRecord.id}` });

      if (remaining < 0) {
        res.warnings.push("تنبيه: لقد تجاوزت هذه الحالة السقف المعتمد لها!");
      } else if (remaining < totalApproved * 0.1 && totalApproved > 0) {
        res.warnings.push("تنبيه: رصيد الاعتماد لهذه الحالة يوشك على النفاذ (أقل من 10%).");
      }

      break;
    }

    case "top_medicines": {
      if (!isManager && user.role !== USER_ROLES[4]) {
        throw new Error("عذراً، ليس لديك صلاحية الاطلاع على تقارير الصيدلية.");
      }

      const topMed = await prisma.pharmacyRecord.groupBy({
        by: ['medicine'],
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5
      });

      res.summary = "إليك أكثر 5 أدوية تم صرفها في النظام:";
      res.details = topMed.map((m: any, i: number) => `${i + 1}. ${m.medicine} (الكمية: ${m._sum.quantity})`).join("\n");
      break;
    }

    case "top_cases": {
      if (!isManager && !canUserPerform(user as any, "finance", "read")) {
        throw new Error("عذراً، ليس لديك صلاحية للاطلاع على تقارير المالية.");
      }

      // Group expenses by case
      const topCases = await prisma.patientCaseExpense.groupBy({
        by: ['caseId'],
        _sum: { amount: true },
        orderBy: { _sum: { amount: 'desc' } },
        take: 5
      });

      const caseIds = topCases.map(tc => tc.caseId);
      const caseDetails = await prisma.case.findMany({
        where: { id: { in: caseIds } },
        select: { id: true, caseNumber: true, name: true }
      });

      res.summary = "إليك أعلى 5 حالات من حيث التكلفة المالية والمصروفات:";
      res.details = topCases.map((tc: any, i: number) => {
        const c = caseDetails.find((c: any) => c.id === tc.caseId);
        return `${i + 1}. حالة ${c?.caseNumber || tc.caseId} (${c?.name || 'مجهول'}) - إجمالي المصروف: ${tc._sum.amount} ريال`;
      }).join("\n");
      break;
    }

    case "low_stock_medicines": {
      if (!isManager && user.role !== USER_ROLES[4]) {
        throw new Error("عذراً، ليس لديك صلاحية للاطلاع على المخزون.");
      }

      const lowStock = await prisma.medicine.findMany({
        where: { stockQuantity: { lte: 20 } },
        take: 10,
        orderBy: { stockQuantity: 'asc' }
      });

      if (lowStock.length === 0) {
        res.summary = "ممتاز، المخزون في الصيدلية مستقر ولا توجد أدوية قاربت على الانتهاء.";
      } else {
        res.summary = `يوجد ${lowStock.length} أدوية كمياتها منخفضة وتحتاج لإعادة طلب (النواقص):`;
        res.details = lowStock.map((s, i) => `${i + 1}. ${s.name} (المتبقي: ${s.stockQuantity})`).join("\n");
        res.warnings.push("يرجى مراجعة الصيدلية لرفع طلبية شراء للأدوية الناقصة فوراً.");
      }
      break;
    }

    case "monthly_stats": {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      
      const newCasesCount = await prisma.case.count({ where: { createdAt: { gte: firstDay } } });
      const expensesSum = await prisma.patientCaseExpense.aggregate({
        _sum: { amount: true },
        where: { createdAt: { gte: firstDay } }
      });

      res.summary = `إليك إحصائيات الشهر الحالي (${now.toLocaleString('ar-YE', { month: 'long' })}):`;
      res.numbers = [
        { label: "حالات جديدة", value: newCasesCount },
        { label: "إجمالي المصروفات", value: expensesSum._sum.amount || 0 }
      ];
      break;
    }

    default: {
      // General search fallback
      res.summary = "عذراً، لم أفهم سؤالك بشكل كامل. ولكن أقترح عليك استخدام شريط البحث المتقدم في أعلى الصفحة للوصول السريع للمرضى أو الحالات أو الفواتير.";
      break;
    }
  }

  return res;
}






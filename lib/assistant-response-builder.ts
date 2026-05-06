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
    summary: "ظ„ظ… ط£طھظ…ظƒظ† ظ…ظ† ط§ظ„ط¹ط«ظˆط± ط¹ظ„ظ‰ ط¥ط¬ط§ط¨ط© ط¯ظ‚ظٹظ‚ط© ظ„ط³ط¤ط§ظ„ظƒ.",
    numbers: [],
    details: "",
    warnings: [],
    relatedLinks: []
  };

  switch (parsed.intent) {
    case "patient_status": {
      if (!isManager && !canUserPerform(user as any, "cases", "read")) {
        throw new Error("ط¹ط°ط±ط§ظ‹طŒ ظ„ظٹط³ ظ„ط¯ظٹظƒ طµظ„ط§ط­ظٹط© ظ„ظ„ط§ط·ظ„ط§ط¹ ط¹ظ„ظ‰ ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط±ط¶ظ‰.");
      }
      
      const pName = parsed.entities.patientName || parsed.original;
      const patients = await prisma.patient.findMany({
        where: { fullName: { contains: pName, mode: "insensitive" } },
        take: 3,
        include: { cases: { select: { id: true, hospital: true, disease: { select: { name: true } } } } }
      });

      if (patients.length === 0) {
        res.summary = `ظ„ظ… ط£ط¬ط¯ ط£ظٹ ظ…ط±ظٹط¶ ط¨ط§ط³ظ… ظ…ط´ط§ط¨ظ‡ ظ„ظ€ "${pName}".`;
        return res;
      }

      const p = patients[0];
      res.summary = `ظˆط¬ط¯طھ ط§ظ„ظ…ط±ظٹط¶ ${p.fullName}. ظ„ط¯ظٹظ‡ ${p.cases.length} ط­ط§ظ„ط©/ط­ط§ظ„ط§طھ ط·ط¨ظٹط© ظ…ط³ط¬ظ„ط©.`;
      res.details = `ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپ: ${p.phone || 'ط؛ظٹط± ظ…ط³ط¬ظ„'}. ط§ظ„ظ…ط­ط§ظپط¸ط©: ${p.city || 'ط؛ظٹط± ظ…ط³ط¬ظ„'}.`;
      
      p.cases.forEach((c: any) => {
        res.relatedLinks.push({ title: `ط­ط§ظ„ط© #${c.id} - ${c.disease?.name || 'غير محدد'}`, url: `/patients/${p.id}` });
      });

      break;
    }

    case "case_cost": 
    case "case_remaining": {
      if (!isManager && !canUserPerform(user as any, "finance", "read")) {
        throw new Error("ط¹ط°ط±ط§ظ‹طŒ ظ„ظٹط³ ظ„ط¯ظٹظƒ طµظ„ط§ط­ظٹط© ظ„ظ„ط§ط·ظ„ط§ط¹ ط¹ظ„ظ‰ ط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„ظ…ط§ظ„ظٹط©.");
      }

      const cNumber = parsed.entities.caseNumber;
      if (!cNumber) {
        res.summary = "ظٹط±ط¬ظ‰ طھط²ظˆظٹط¯ظٹ ط¨ط±ظ‚ظ… ط§ظ„ط­ط§ظ„ط© ط¨ط§ظ„ط¶ط¨ط· ظ„ظ„ط¨ط­ط« ط¹ظ† ط§ظ„طھظƒظ„ظپط©.";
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
        res.summary = `ظ„ظ… ط£ط¬ط¯ ط­ط§ظ„ط© طھط­ظ…ظ„ ط§ظ„ط±ظ‚ظ… "${cNumber}".`;
        return res;
      }

      const totalApproved = caseRecord.approvals.reduce((acc: number, curr: any) => acc + Number(curr.amount || 0), 0);
      const totalSpent = caseRecord.expenses.reduce((acc: number, curr: any) => acc + Number(curr.amount || 0), 0);
      const remaining = totalApproved - totalSpent;

      res.summary = `ظ…ظ„ط®طµ ط§ظ„طھظƒظ„ظپط© ظ„ظ„ط­ط§ظ„ط© ط±ظ‚ظ… ${caseRecord.caseNumber} (ط§ظ„ظ…ط±ظٹط¶: ${caseRecord.name || 'ط؛ظٹط± ظ…ط¹ط±ظˆظپ'}):`;
      res.numbers = [
        { label: "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط§ط¹طھظ…ط§ط¯ط§طھ", value: totalApproved },
        { label: "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظ…طµط±ظˆظپط§طھ", value: totalSpent },
        { label: "ط§ظ„ظ…طھط¨ظ‚ظٹ", value: remaining }
      ];

      res.relatedLinks.push({ title: `ط¹ط±ط¶ ظ…ظ„ظپ ط§ظ„ط­ط§ظ„ط© ${caseRecord.caseNumber}`, url: `/cases/${caseRecord.id}` });

      if (remaining < 0) {
        res.warnings.push("طھظ†ط¨ظٹظ‡: ظ„ظ‚ط¯ طھط¬ط§ظˆط²طھ ظ‡ط°ظ‡ ط§ظ„ط­ط§ظ„ط© ط§ظ„ط³ظ‚ظپ ط§ظ„ظ…ط¹طھظ…ط¯ ظ„ظ‡ط§!");
      } else if (remaining < totalApproved * 0.1 && totalApproved > 0) {
        res.warnings.push("طھظ†ط¨ظٹظ‡: ط±طµظٹط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯ ظ„ظ‡ط°ظ‡ ط§ظ„ط­ط§ظ„ط© ظٹظˆط´ظƒ ط¹ظ„ظ‰ ط§ظ„ظ†ظپط§ط° (ط£ظ‚ظ„ ظ…ظ† 10%).");
      }

      break;
    }

    case "top_medicines": {
      if (!isManager && user.role !== USER_ROLES[4]) {
        throw new Error("ط¹ط°ط±ط§ظ‹طŒ ظ„ظٹط³ ظ„ط¯ظٹظƒ طµظ„ط§ط­ظٹط© ط§ظ„ط§ط·ظ„ط§ط¹ ط¹ظ„ظ‰ طھظ‚ط§ط±ظٹط± ط§ظ„طµظٹط¯ظ„ظٹط©.");
      }

      const topMed = await prisma.pharmacyRecord.groupBy({
        by: ['medicine'],
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5
      });

      res.summary = "ط¥ظ„ظٹظƒ ط£ظƒط«ط± 5 ط£ط¯ظˆظٹط© طھظ… طµط±ظپظ‡ط§ ظپظٹ ط§ظ„ظ†ط¸ط§ظ…:";
      res.details = topMed.map((m: any, i: number) => `${i + 1}. ${m.medicine} (ط§ظ„ظƒظ…ظٹط©: ${m._sum.quantity})`).join("\n");
      break;
    }

    case "top_cases": {
      if (!isManager && !canUserPerform(user as any, "finance", "read")) {
        throw new Error("ط¹ط°ط±ط§ظ‹طŒ ظ„ظٹط³ ظ„ط¯ظٹظƒ طµظ„ط§ط­ظٹط© ظ„ظ„ط§ط·ظ„ط§ط¹ ط¹ظ„ظ‰ طھظ‚ط§ط±ظٹط± ط§ظ„ظ…ط§ظ„ظٹط©.");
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

      res.summary = "ط¥ظ„ظٹظƒ ط£ط¹ظ„ظ‰ 5 ط­ط§ظ„ط§طھ ظ…ظ† ط­ظٹط« ط§ظ„طھظƒظ„ظپط© ط§ظ„ظ…ط§ظ„ظٹط© ظˆط§ظ„ظ…طµط±ظˆظپط§طھ:";
      res.details = topCases.map((tc: any, i: number) => {
        const c = caseDetails.find((c: any) => c.id === tc.caseId);
        return `${i + 1}. ط­ط§ظ„ط© ${c?.caseNumber || tc.caseId} (${c?.name || 'ظ…ط¬ظ‡ظˆظ„'}) - ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظ…طµط±ظˆظپ: ${tc._sum.amount} ط±ظٹط§ظ„`;
      }).join("\n");
      break;
    }

    case "low_stock_medicines": {
      if (!isManager && user.role !== USER_ROLES[4]) {
        throw new Error("ط¹ط°ط±ط§ظ‹طŒ ظ„ظٹط³ ظ„ط¯ظٹظƒ طµظ„ط§ط­ظٹط© ظ„ظ„ط§ط·ظ„ط§ط¹ ط¹ظ„ظ‰ ط§ظ„ظ…ط®ط²ظˆظ†.");
      }

      const lowStock = await prisma.medicine.findMany({
        where: { stockQuantity: { lte: 20 } },
        take: 10,
        orderBy: { stockQuantity: 'asc' }
      });

      if (lowStock.length === 0) {
        res.summary = "ظ…ظ…طھط§ط²طŒ ط§ظ„ظ…ط®ط²ظˆظ† ظپظٹ ط§ظ„طµظٹط¯ظ„ظٹط© ظ…ط³طھظ‚ط± ظˆظ„ط§ طھظˆط¬ط¯ ط£ط¯ظˆظٹط© ظ‚ط§ط±ط¨طھ ط¹ظ„ظ‰ ط§ظ„ط§ظ†طھظ‡ط§ط،.";
      } else {
        res.summary = `ظٹظˆط¬ط¯ ${lowStock.length} ط£ط¯ظˆظٹط© ظƒظ…ظٹط§طھظ‡ط§ ظ…ظ†ط®ظپط¶ط© ظˆطھط­طھط§ط¬ ظ„ط¥ط¹ط§ط¯ط© ط·ظ„ط¨ (ط§ظ„ظ†ظˆط§ظ‚طµ):`;
        res.details = lowStock.map((s, i) => `${i + 1}. ${s.name} (ط§ظ„ظ…طھط¨ظ‚ظٹ: ${s.stockQuantity})`).join("\n");
        res.warnings.push("ظٹط±ط¬ظ‰ ظ…ط±ط§ط¬ط¹ط© ط§ظ„طµظٹط¯ظ„ظٹط© ظ„ط±ظپط¹ ط·ظ„ط¨ظٹط© ط´ط±ط§ط، ظ„ظ„ط£ط¯ظˆظٹط© ط§ظ„ظ†ط§ظ‚طµط© ظپظˆط±ط§ظ‹.");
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

      res.summary = `ط¥ظ„ظٹظƒ ط¥ط­طµط§ط¦ظٹط§طھ ط§ظ„ط´ظ‡ط± ط§ظ„ط­ط§ظ„ظٹ (${now.toLocaleString('ar-YE', { month: 'long' })}):`;
      res.numbers = [
        { label: "ط­ط§ظ„ط§طھ ط¬ط¯ظٹط¯ط©", value: newCasesCount },
        { label: "ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظ…طµط±ظˆظپط§طھ", value: expensesSum._sum.amount || 0 }
      ];
      break;
    }

    default: {
      // General search fallback
      res.summary = "ط¹ط°ط±ط§ظ‹طŒ ظ„ظ… ط£ظپظ‡ظ… ط³ط¤ط§ظ„ظƒ ط¨ط´ظƒظ„ ظƒط§ظ…ظ„. ظˆظ„ظƒظ† ط£ظ‚طھط±ط­ ط¹ظ„ظٹظƒ ط§ط³طھط®ط¯ط§ظ… ط´ط±ظٹط· ط§ظ„ط¨ط­ط« ط§ظ„ظ…طھظ‚ط¯ظ… ظپظٹ ط£ط¹ظ„ظ‰ ط§ظ„طµظپط­ط© ظ„ظ„ظˆطµظˆظ„ ط§ظ„ط³ط±ظٹط¹ ظ„ظ„ظ…ط±ط¶ظ‰ ط£ظˆ ط§ظ„ط­ط§ظ„ط§طھ ط£ظˆ ط§ظ„ظپظˆط§طھظٹط±.";
      break;
    }
  }

  return res;
}





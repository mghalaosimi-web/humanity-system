import { prisma } from "@/lib/prisma";
import { AuthSession } from "@/types/auth";

export interface SearchResult {
  id: string;
  type: "patient" | "case" | "finance" | "pharmacy" | "service";
  title: string;
  description: string;
  actionUrl: string;
  matchScore?: number;
}

export class GlobalSearchService {
  /**
   * Parse query for smart commands like `patient:Ahmed phone:777`
   */
  static parseQuery(q: string) {
    const filters: Record<string, string> = {};
    const words: string[] = [];

    const tokens = q.split(/\s+/);
    for (const token of tokens) {
      if (token.includes(":")) {
        const [key, ...rest] = token.split(":");
        if (["patient", "case", "phone", "hospital", "disease"].includes(key.toLowerCase())) {
          filters[key.toLowerCase()] = rest.join(":");
          continue;
        }
      }
      words.push(token);
    }

    return {
      text: words.join(" ").trim(),
      filters
    };
  }

  static async search(query: string, user: AuthSession, limit = 5): Promise<SearchResult[]> {
    if (!query || query.trim() === "") return [];

    const { text, filters } = this.parseQuery(query);
    const results: SearchResult[] = [];
    const isManager = user.role === "مدير النظام" || user.role === "مالك النظام" || user.role === "نائب المدير";

    const canReadPatients = isManager || true; // Adjust according to real permissions
    const canReadCases = isManager || true;
    const canReadFinance = isManager || user.role === "محاسب";
    const canReadPharmacy = isManager || user.role === "صيدلي";

    const promises: Promise<void>[] = [];

    // --- 1. PATIENTS ---
    if (canReadPatients && (!Object.keys(filters).length || filters.patient || filters.phone)) {
      promises.push((async () => {
        const where: any = {};
        if (filters.patient) where.name = { contains: filters.patient, mode: "insensitive" };
        if (filters.phone) where.phone = { contains: filters.phone };
        if (text) {
          where.OR = [
            { name: { contains: text, mode: "insensitive" } },
            { phone: { contains: text } },
            { governorate: { contains: text, mode: "insensitive" } }
          ];
        }

        const patients = await prisma.patient.findMany({
          where,
          select: { id: true, name: true, phone: true, governorate: true },
          take: limit
        });

        for (const p of patients) {
          results.push({
            id: `p-${p.id}`,
            type: "patient",
            title: p.name,
            description: `هاتف: ${p.phone || 'لا يوجد'} | محافظة: ${p.governorate || 'غير محدد'}`,
            actionUrl: `/patients/${p.id}`
          });
        }
      })());
    }

    // --- 2. CASES ---
    if (canReadCases && (!Object.keys(filters).length || filters.case || filters.hospital || filters.disease)) {
      promises.push((async () => {
        const where: any = {};
        if (filters.case) where.caseNumber = { contains: filters.case, mode: "insensitive" };
        if (filters.hospital) where.hospital = { contains: filters.hospital, mode: "insensitive" };
        if (filters.disease) where.disease = { contains: filters.disease, mode: "insensitive" };
        if (text) {
          where.OR = [
            { caseNumber: { contains: text, mode: "insensitive" } },
            { disease: { contains: text, mode: "insensitive" } },
            { hospital: { contains: text, mode: "insensitive" } },
            { doctor: { contains: text, mode: "insensitive" } },
          ];
        }

        const cases = await prisma.case.findMany({
          where,
          select: { id: true, caseNumber: true, disease: true, hospital: true, patient: { select: { name: true } } },
          take: limit
        });

        for (const c of cases) {
          results.push({
            id: `c-${c.id}`,
            type: "case",
            title: `حالة: ${c.caseNumber} - ${c.patient?.name || 'مجهول'}`,
            description: `تشخيص: ${c.disease || 'غير محدد'} | مستشفى: ${c.hospital || 'غير محدد'}`,
            actionUrl: `/cases/${c.id}`
          });
        }
      })());
    }

    // --- 3. FINANCE ---
    if (canReadFinance && (!Object.keys(filters).length || filters.case)) {
      promises.push((async () => {
        const where: any = {};
        if (filters.case) where.approvalNumber = { contains: filters.case, mode: "insensitive" };
        if (text) {
          where.OR = [
            { approvalNumber: { contains: text, mode: "insensitive" } },
            { coveredItems: { contains: text, mode: "insensitive" } }
          ];
        }

        const approvals = await prisma.caseApproval.findMany({
          where,
          select: { id: true, approvalNumber: true, amount: true, approvalType: true, case: { select: { caseNumber: true } } },
          take: limit
        });

        for (const app of approvals) {
          results.push({
            id: `f-${app.id}`,
            type: "finance",
            title: `اعتماد: ${app.approvalNumber}`,
            description: `نوع: ${app.approvalType} | مبلغ: ${app.amount} | حالة: ${app.case?.caseNumber}`,
            actionUrl: `/finance/approvals/${app.id}`
          });
        }
      })());
    }

    // --- 4. PHARMACY ---
    if (canReadPharmacy && (!Object.keys(filters).length || filters.case)) {
      promises.push((async () => {
        const where: any = {};
        if (text) {
          where.OR = [
            { medicine: { contains: text, mode: "insensitive" } },
            { patient: { contains: text, mode: "insensitive" } },
            { disease: { contains: text, mode: "insensitive" } }
          ];
        }

        const records = await prisma.pharmacyRecord.findMany({
          where,
          select: { id: true, medicine: true, patient: true, quantity: true, caseId: true },
          take: limit
        });

        for (const r of records) {
          results.push({
            id: `ph-${r.id}`,
            type: "pharmacy",
            title: `دواء: ${r.medicine}`,
            description: `مريض: ${r.patient} | كمية: ${r.quantity}`,
            actionUrl: r.caseId ? `/cases/${r.caseId}` : `/pharmacy`
          });
        }
      })());
    }

    // Await all parallel searches
    await Promise.all(promises);

    // Optional: Sort results based on some logic (e.g. relevance if implemented later)
    return results;
  }
}

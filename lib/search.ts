import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { AuthSession, USER_ROLES } from "@/types/auth";

export interface SearchResult {
  id: string;
  type: "patient" | "case" | "finance" | "pharmacy" | "service" | "prisoner" | "user";
  title: string;
  description: string;
  actionUrl: string;
  matchScore?: number;
}

interface FilterParsingResult {
  text: string;
  filters: Record<string, string>;
}

export class GlobalSearchService {
  /**
   * Helper to normalize Arabic characters for robust fuzzy matching
   */
  static normalizeArabic(value: string): string {
    return value
      .toLowerCase()
      .replace(/[أإآ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/[ًٌٍَُِّْـ]/g, "")
      .trim();
  }

  /**
   * Parse query for smart commands like `patient:Ahmed phone:777`
   */
  static parseQuery(q: string): FilterParsingResult {
    const filters: Record<string, string> = {};
    const words: string[] = [];

    const tokens = q.split(/\s+/);
    for (const token of tokens) {
      if (token.includes(":")) {
        const [key, ...rest] = token.split(":");
        const filterKey = key.toLowerCase();
        if (["patient", "case", "phone", "hospital", "disease", "prisoner", "user"].includes(filterKey)) {
          filters[filterKey] = rest.join(":");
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

  static async search(query: string, user: AuthSession, limit = 20): Promise<SearchResult[]> {
    if (!query || query.trim() === "") return [];

    const { text, filters } = this.parseQuery(query);
    const results: SearchResult[] = [];
    const isManager = user.role === USER_ROLES[0] || user.role === USER_ROLES[1] || user.role === USER_ROLES[2];

    // RBAC validation checks
    const canReadPatients = isManager || user.role === "إداري" || user.role === "نائب المدير" || user.role === "صيدلي";
    const canReadCases = isManager || user.role === "إداري" || user.role === "نائب المدير" || user.role === "صيدلي";
    const canReadPrisoners = isManager || user.role === "إداري" || user.role === "نائب المدير";
    const canReadFinance = isManager || user.role === "محاسب";
    const canReadPharmacy = isManager || user.role === "صيدلي";
    const canReadUsers = isManager; // Strict management control for users

    const promises: Promise<void>[] = [];

    // --- 1. PATIENTS ---
    if (canReadPatients && (!Object.keys(filters).length || filters.patient || filters.phone)) {
      promises.push((async () => {
        const hasSpecificFilter = filters.patient || filters.phone;
        const patientSearchText = filters.patient || text;
        const phoneSearchText = filters.phone || text;

        const where: Prisma.PatientWhereInput = {};
        if (hasSpecificFilter) {
          if (filters.patient) where.fullName = { contains: filters.patient, mode: "insensitive" };
          if (filters.phone) where.phone = { contains: filters.phone };
        } else if (text) {
          where.OR = [
            { fullName: { contains: patientSearchText, mode: "insensitive" } },
            { phone: { contains: phoneSearchText } },
            { city: { contains: text, mode: "insensitive" } },
            { companionName: { contains: text, mode: "insensitive" } }
          ];
        }

        const patients = await prisma.patient.findMany({
          where,
          select: { id: true, fullName: true, phone: true, city: true, companionName: true },
          take: limit
        });

        for (const p of patients) {
          results.push({
            id: `p-${p.id}`,
            type: "patient",
            title: p.fullName,
            description: `هاتف: ${p.phone || 'لا يوجد'} | مدينة: ${p.city || 'غير محدد'} | مرافق: ${p.companionName || 'لا يوجد'}`,
            actionUrl: `/patients/${p.id}`
          });
        }
      })());
    }

    // --- 2. PRISONERS ---
    if (canReadPrisoners && (!Object.keys(filters).length || filters.prisoner)) {
      promises.push((async () => {
        const prisonerSearchText = filters.prisoner || text;

        const where: Prisma.PrisonerWhereInput = {};
        if (prisonerSearchText) {
          where.OR = [
            { name: { contains: prisonerSearchText, mode: "insensitive" } },
            { prisonerNumber: { contains: prisonerSearchText, mode: "insensitive" } },
            { prisonName: { contains: prisonerSearchText, mode: "insensitive" } },
            { prisonCity: { contains: prisonerSearchText, mode: "insensitive" } },
            { diagnosis: { contains: prisonerSearchText, mode: "insensitive" } }
          ];
        }

        const prisoners = await prisma.prisoner.findMany({
          where,
          select: { id: true, name: true, prisonerNumber: true, prisonName: true, prisonCity: true, diagnosis: true },
          take: limit
        });

        for (const pr of prisoners) {
          results.push({
            id: `pr-${pr.id}`,
            type: "prisoner",
            title: `نزيل: ${pr.name}`,
            description: `رقم: ${pr.prisonerNumber || 'غير محدد'} | سجن: ${pr.prisonName} (${pr.prisonCity}) | تشخيص: ${pr.diagnosis}`,
            actionUrl: `/prisoners/${pr.id}`
          });
        }
      })());
    }

    // --- 3. PHARMACY (MEDICINES & PHARMACY RECORDS) ---
    if (canReadPharmacy) {
      promises.push((async () => {
        if (text) {
          // A. Medicines
          const medicines = await prisma.medicine.findMany({
            where: {
              OR: [
                { name: { contains: text, mode: "insensitive" } },
                { category: { contains: text, mode: "insensitive" } },
                { supplier: { contains: text, mode: "insensitive" } }
              ]
            },
            select: { id: true, name: true, category: true, stockQuantity: true, supplier: true },
            take: limit
          });

          for (const m of medicines) {
            results.push({
              id: `med-${m.id}`,
              type: "pharmacy",
              title: `دواء: ${m.name}`,
              description: `فئة: ${m.category || 'غير محددة'} | مخزون: ${m.stockQuantity} | مورد: ${m.supplier || 'غير محدد'}`,
              actionUrl: `/pharmacy`
            });
          }

          // B. Pharmacy records
          const records = await prisma.pharmacyRecord.findMany({
            where: {
              OR: [
                { medicine: { contains: text, mode: "insensitive" } },
                { patient: { contains: text, mode: "insensitive" } },
                { disease: { contains: text, mode: "insensitive" } }
              ]
            },
            select: { id: true, medicine: true, patient: true, disease: true, sourceType: true, caseId: true },
            take: limit
          });

          for (const r of records) {
            results.push({
              id: `ph-${r.id}`,
              type: "pharmacy",
              title: `صرف دواء: ${r.medicine}`,
              description: `مريض: ${r.patient} | تشخيص: ${r.disease} | مصدر: ${r.sourceType === 'inside' ? 'داخلي' : 'خارجي'}`,
              actionUrl: r.caseId ? `/cases/${r.caseId}` : `/pharmacy`
            });
          }
        }
      })());
    }

    // --- 4. FINANCE (TRANSACTIONS & APPROVALS) ---
    if (canReadFinance) {
      promises.push((async () => {
        if (text) {
          // A. Financial Transactions
          const txs = await prisma.financialTransaction.findMany({
            where: {
              notes: { contains: text, mode: "insensitive" }
            },
            select: { id: true, notes: true, amount: true, transactionType: true },
            take: limit
          });

          for (const tx of txs) {
            results.push({
              id: `ft-${tx.id}`,
              type: "finance",
              title: `حركة مالية: ${tx.notes}`,
              description: `مبلغ: ${tx.amount} | نوع: ${tx.transactionType === 'expense' ? 'مصروف' : 'إيراد'}`,
              actionUrl: `/finance`
            });
          }

          // B. Patient Case Approvals
          const approvals = await prisma.patientCaseApproval.findMany({
            where: {
              OR: [
                { approvalNumber: { contains: text, mode: "insensitive" } },
                { reason: { contains: text, mode: "insensitive" } },
                { notes: { contains: text, mode: "insensitive" } }
              ]
            },
            select: { id: true, approvalNumber: true, amount: true, type: true, reason: true, caseId: true },
            take: limit
          });

          for (const app of approvals) {
            results.push({
              id: `app-${app.id}`,
              type: "finance",
              title: `اعتماد حالة: ${app.approvalNumber}`,
              description: `مبلغ: ${app.amount} | نوع: ${app.type} | سبب: ${app.reason || 'غير محدد'}`,
              actionUrl: `/patient-cases/${app.caseId}`
            });
          }
        }
      })());
    }

    // --- 5. USERS ---
    if (canReadUsers && (!Object.keys(filters).length || filters.user)) {
      promises.push((async () => {
        const userSearchText = filters.user || text;

        const where: Prisma.UserWhereInput = {};
        if (userSearchText) {
          where.OR = [
            { name: { contains: userSearchText, mode: "insensitive" } },
            { username: { contains: userSearchText, mode: "insensitive" } },
            { employeeNumber: { contains: userSearchText, mode: "insensitive" } },
            { email: { contains: userSearchText, mode: "insensitive" } },
            { role: { contains: userSearchText, mode: "insensitive" } },
            { department: { contains: userSearchText, mode: "insensitive" } }
          ];
        }

        const staffUsers = await prisma.user.findMany({
          where,
          select: { id: true, name: true, username: true, employeeNumber: true, role: true, department: true },
          take: limit
        });

        for (const u of staffUsers) {
          results.push({
            id: `u-${u.id}`,
            type: "user",
            title: `موظف: ${u.name}`,
            description: `رقم: ${u.employeeNumber} | اسم مستخدم: ${u.username} | دور: ${u.role} | قسم: ${u.department}`,
            actionUrl: `/users`
          });
        }
      })());
    }

    // --- 6. CASES (BACKWARDS COMPATIBILITY) ---
    if (canReadCases && (!Object.keys(filters).length || filters.case || filters.hospital || filters.disease)) {
      promises.push((async () => {
        const where: Prisma.CaseWhereInput = {};
        if (filters.case) where.caseNumber = { contains: filters.case, mode: "insensitive" };
        if (filters.hospital) where.hospital = { contains: filters.hospital, mode: "insensitive" };
        if (filters.disease) where.diagnosis = { contains: filters.disease, mode: "insensitive" };
        if (text) {
          where.OR = [
            { caseNumber: { contains: text, mode: "insensitive" } },
            { diagnosis: { contains: text, mode: "insensitive" } },
            { hospital: { contains: text, mode: "insensitive" } },
            { name: { contains: text, mode: "insensitive" } }
          ];
        }

        const cases = await prisma.case.findMany({
          where,
          select: { id: true, caseNumber: true, diagnosis: true, hospital: true, name: true },
          take: limit
        });

        for (const c of cases) {
          results.push({
            id: `c-${c.id}`,
            type: "case",
            title: `ملف حالة: ${c.caseNumber} - ${c.name || 'مجهول'}`,
            description: `تشخيص: ${c.diagnosis || 'غير محدد'} | مستشفى: ${c.hospital || 'غير محدد'}`,
            actionUrl: `/cases/${c.id}`
          });
        }
      })());
    }

    // Await all parallel searches
    await Promise.all(promises);

    // Fuzzy Relevance Scoring in memory
    const normalizedQuery = this.normalizeArabic(text);
    const queryTokens = normalizedQuery.split(/\s+/).filter((t) => t.length > 1);

    if (queryTokens.length > 0) {
      for (const res of results) {
        const normalizedTitle = this.normalizeArabic(res.title);
        const normalizedDesc = this.normalizeArabic(res.description);
        const combinedText = `${normalizedTitle} ${normalizedDesc}`;

        let score = 0;
        for (const token of queryTokens) {
          if (combinedText.includes(token)) {
            score += 10;
            if (normalizedTitle.includes(token)) {
              score += 15; // Extra weight if token is in title
            }
          }
        }
        res.matchScore = score;
      }

      // Sort by relevance score desc
      results.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
    }

    return results.slice(0, limit);
  }
}



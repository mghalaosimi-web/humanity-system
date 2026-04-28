import { describe, it, expect } from "vitest";
import {
  formatCurrency,
  getCaseRemainingAmount,
  getCaseFinancialStatus,
  getFinancialStatusTone,
  getUtilizationPercentage,
  isRepublicHospital,
  isSanaaReferral,
} from "./cases";
import type { CaseRecord } from "@/types/case";

const createMockCase = (overrides: Partial<CaseRecord>): CaseRecord => {
  return {
    approvedType: "اعتماد محدود بسقف",
    approvedAmount: 100000,
    usedAmount: 0,
    hospital: "مستشفى السلام",
    ...overrides,
  } as CaseRecord;
};

describe("Cases Utility Functions", () => {
  describe("formatCurrency", () => {
    it("should format numbers with currency styling appropriately", () => {
      const formatted = formatCurrency(1234567.89);
      // Note: exact comma/separator varies by Node version Intl implementation, 
      // but it should contain the digits in formatted chunks.
      expect(formatted).toMatch(/1.*234.*567/);
    });
  });

  describe("getCaseRemainingAmount", () => {
    it("should return null if the approval is open", () => {
      const caseItem = createMockCase({ approvedType: "مفتوح" });
      expect(getCaseRemainingAmount(caseItem)).toBeNull();
    });

    it("should calculate remaining amount correctly for capped approvals", () => {
      const caseItem = createMockCase({ approvedAmount: 50000, usedAmount: 20000 });
      expect(getCaseRemainingAmount(caseItem)).toBe(30000);
    });

    it("should return 0 if used amount exceeds approved amount", () => {
      const caseItem = createMockCase({ approvedAmount: 50000, usedAmount: 60000 });
      expect(getCaseRemainingAmount(caseItem)).toBe(0);
    });
  });

  describe("getCaseFinancialStatus", () => {
    it("should return 'مفتوح' for open approvals", () => {
      const caseItem = createMockCase({ approvedType: "اعتماد مفتوح" });
      expect(getCaseFinancialStatus(caseItem)).toBe("مفتوح");
    });

    it("should return 'نشط' if approved amount is 0 or less", () => {
      const caseItem = createMockCase({ approvedAmount: 0 });
      expect(getCaseFinancialStatus(caseItem)).toBe("نشط");
    });

    it("should return 'منتهي' if used amount is equal or greater than approved amount", () => {
      const caseItem = createMockCase({ approvedAmount: 100, usedAmount: 100 });
      expect(getCaseFinancialStatus(caseItem)).toBe("منتهي");
    });

    it("should return 'قارب على الانتهاء' if usage is 80% or more", () => {
      const caseItem = createMockCase({ approvedAmount: 100, usedAmount: 85 });
      expect(getCaseFinancialStatus(caseItem)).toBe("قارب على الانتهاء");
    });

    it("should return 'نشط' for normal healthy usage under 80%", () => {
      const caseItem = createMockCase({ approvedAmount: 100, usedAmount: 50 });
      expect(getCaseFinancialStatus(caseItem)).toBe("نشط");
    });
  });

  describe("getFinancialStatusTone", () => {
    it("should return the correct CSS class strings based on status", () => {
      expect(getFinancialStatusTone("منتهي")).toContain("rose");
      expect(getFinancialStatusTone("قارب على الانتهاء")).toContain("amber");
      expect(getFinancialStatusTone("مفتوح")).toContain("sky");
      expect(getFinancialStatusTone("نشط")).toContain("emerald");
    });
  });

  describe("getUtilizationPercentage", () => {
    it("should return null for open approvals or 0 approved amount", () => {
      expect(getUtilizationPercentage(createMockCase({ approvedType: "مفتوح" }))).toBeNull();
      expect(getUtilizationPercentage(createMockCase({ approvedAmount: 0 }))).toBeNull();
    });

    it("should calculate correct percentage capped at 100%", () => {
      expect(getUtilizationPercentage(createMockCase({ approvedAmount: 100, usedAmount: 45 }))).toBe(45);
      expect(getUtilizationPercentage(createMockCase({ approvedAmount: 100, usedAmount: 150 }))).toBe(100);
    });
  });

  describe("Hospital and Referral Checks", () => {
    it("identifies Republic/Hajjah hospital", () => {
      expect(isRepublicHospital(createMockCase({ hospital: "مستشفى حجة العام" }))).toBe(true);
      expect(isRepublicHospital(createMockCase({ hospital: "هيئة المستشفى الجمهوري" }))).toBe(true);
      expect(isRepublicHospital(createMockCase({ hospital: "مستشفى السلام" }))).toBe(false);
    });

    it("identifies Sanaa referrals", () => {
      expect(isSanaaReferral(createMockCase({ hospital: "مستشفى الثورة بصنعاء" }))).toBe(true);
    });
  });
});
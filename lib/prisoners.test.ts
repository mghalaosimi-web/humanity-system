import { describe, it, expect } from "vitest";
import {
  getPrisonerRemainingAmount,
  getPrisonerFinancialStatus,
  getPrisonerStatusTone,
} from "./prisoners";
import type { PrisonerRecord } from "@/types/prisoner";

const createMockPrisoner = (overrides: Partial<PrisonerRecord>): PrisonerRecord => {
  return {
    approvedType: "اعتماد محدود بسقف",
    approvedAmount: 100000,
    usedAmount: 0,
    ...overrides,
  } as PrisonerRecord;
};

describe("Prisoners Utility Functions", () => {
  describe("getPrisonerRemainingAmount", () => {
    it("should return null if the approval is open", () => {
      const prisoner = createMockPrisoner({ approvedType: "مفتوح" });
      expect(getPrisonerRemainingAmount(prisoner)).toBeNull();
    });

    it("should calculate remaining amount correctly for capped approvals", () => {
      const prisoner = createMockPrisoner({ approvedAmount: 50000, usedAmount: 20000 });
      expect(getPrisonerRemainingAmount(prisoner)).toBe(30000);
    });

    it("should return 0 if used amount exceeds approved amount", () => {
      const prisoner = createMockPrisoner({ approvedAmount: 50000, usedAmount: 60000 });
      expect(getPrisonerRemainingAmount(prisoner)).toBe(0);
    });
  });

  describe("getPrisonerFinancialStatus", () => {
    it("should return 'نشط' for open approvals", () => {
      const prisoner = createMockPrisoner({ approvedType: "مفتوح" });
      expect(getPrisonerFinancialStatus(prisoner)).toBe("نشط");
    });

    it("should return 'منتهي' if used amount is equal or greater than approved amount", () => {
      const prisoner = createMockPrisoner({ approvedAmount: 100, usedAmount: 100 });
      expect(getPrisonerFinancialStatus(prisoner)).toBe("منتهي");
    });

    it("should return 'قارب على الانتهاء' if usage is 80% or more", () => {
      const prisoner = createMockPrisoner({ approvedAmount: 100, usedAmount: 85 });
      expect(getPrisonerFinancialStatus(prisoner)).toBe("قارب على الانتهاء");
    });
  });

  describe("getPrisonerStatusTone", () => {
    it("should return the correct CSS class strings based on status", () => {
      expect(getPrisonerStatusTone("منتهي")).toContain("rose");
      expect(getPrisonerStatusTone("قارب على الانتهاء")).toContain("amber");
      expect(getPrisonerStatusTone("نشط")).toContain("emerald");
    });
  });
});

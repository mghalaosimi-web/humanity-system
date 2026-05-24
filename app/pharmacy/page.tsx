"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import Link from "next/link";
import EmptyState from "@/components/feedback/empty-state";
import LoadingBlock from "@/components/feedback/loading-block";
import { TableSkeleton, DashboardSkeleton } from "@/components/shared/skeleton";
import { useToast } from "@/components/feedback/toast-provider";
import ProtectedPage from "@/components/layout/protected-page";
import PaginationControls from "@/components/shared/pagination-controls";
import SmartSelectWithCreate, {
  type SmartSelectOption,
} from "@/components/ui/smart-select-with-create";
import SmartFilterBar from "@/components/shared/smart-filter-bar";
import MobileListCard from "@/components/shared/mobile-list-card";
import { fetchPatients } from "@/lib/api-client";
import { canUserPerform } from "@/lib/permissions";
import { useCurrentUser } from "@/providers/current-user-provider";
import type { PatientRecord } from "@/types/patient";

type MedicineRecord = {
  id: number;
  name: string;
  category?: string | null;
  unit?: string | null;
  defaultPrice: number;
  stockQuantity: number;
  minStockAlert: number;
  expiryDate?: string | null;
  supplier?: string | null;
  notes?: string | null;
  active: boolean;
};

type PrescriptionRecord = {
  id: number;
  caseId: number;
  patientId: number;
  doctorName?: string | null;
  diagnosis?: string | null;
  notes?: string | null;
  createdAt: string;
  patient?: { id: number; fullName?: string | null } | null;
  patientCase?: { id: number; caseType?: string | null; status?: string | null } | null;
  items?: Array<{
    id: number;
    medicineId?: number | null;
    medicineName: string;
    quantity: number;
    unitPrice: number;
    total: number;
    dosage?: string | null;
    duration?: string | null;
    instructions?: string | null;
  }>;
  createdBy?: { name?: string | null } | null;
};

type StockMovementRecord = {
  id: number;
  medicineId: number;
  type: string;
  quantity: number;
  reason?: string | null;
  createdAt: string;
  medicine?: { id: number; name: string } | null;
  createdBy?: { name?: string | null } | null;
  patientCase?: { id: number; patient?: { id: number; fullName?: string | null } | null } | null;
};

type DirectDispenseRecord = {
  id: number;
  patientName: string;
  patientPhone?: string | null;
  age?: string | null;
  diagnosis?: string | null;
  medicineId?: number | null;
  medicineName: string;
  quantity: number;
  unitPrice: number;
  total: number;
  notes?: string | null;
  dispensedAt: string;
  dispensedBy?: { name?: string | null } | null;
};

type MedicineFormState = {
  name: string;
  category: string;
  unit: string;
  defaultPrice: string;
  stockQuantity: string;
  minStockAlert: string;
  expiryDate: string;
  supplier: string;
  notes: string;
  active: boolean;
};

type StockFormState = {
  medicineId: string;
  type: "IN" | "ADJUSTMENT";
  quantity: string;
  reason: string;
};

type DirectDispenseFormState = {
  patientName: string;
  patientPhone: string;
  age: string;
  diagnosis: string;
  notes: string;
};

type RegisteredDispenseState = {
  patientId: string;
  caseId: string;
};

type SelectedMedicineDraft = {
  medicineId: number;
  quantity: string;
  unitPrice: string;
  dosage: string;
  duration: string;
  instructions: string;
};

type ActionPanel = "medicine" | "registered" | "direct" | "stock";
type ResponseEnvelope = { error?: string; message?: string };
type PaginationMeta = { page: number; take: number; total: number; totalPages: number };
type MedicinesPayload = { data?: MedicineRecord[]; meta?: PaginationMeta & { categories?: string[] } };
type PrescriptionsPayload = { data?: PrescriptionRecord[]; meta?: PaginationMeta };
type MovementsPayload = { data?: StockMovementRecord[]; meta?: PaginationMeta };
type DirectDispensesPayload = { data?: DirectDispenseRecord[]; meta?: PaginationMeta };

const defaultMedicineForm: MedicineFormState = {
  name: "",
  category: "",
  unit: "",
  defaultPrice: "",
  stockQuantity: "",
  minStockAlert: "10",
  expiryDate: "",
  supplier: "",
  notes: "",
  active: true,
};

const defaultStockForm: StockFormState = {
  medicineId: "",
  type: "IN",
  quantity: "",
  reason: "",
};

const defaultDirectDispenseForm: DirectDispenseFormState = {
  patientName: "",
  patientPhone: "",
  age: "",
  diagnosis: "",
  notes: "",
};

const defaultRegisteredDispense: RegisteredDispenseState = {
  patientId: "",
  caseId: "",
};

const MEDICINES_PAGE_SIZE = 12;
const MOVEMENTS_PAGE_SIZE = 12;

const inputClassName =
  "w-full rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--text)] outline-none transition focus:border-[var(--accent)]/60";

const PH_TEXT = {
  title: "\u0645\u0631\u0643\u0632\u0020\u0627\u0644\u0635\u064a\u062f\u0644\u064a\u0629",
  subtitle: "\u0645\u062a\u0627\u0628\u0639\u0629\u0020\u0627\u0644\u0623\u062f\u0648\u064a\u0629\u0020\u0648\u0627\u0644\u0645\u062e\u0632\u0648\u0646\u0020\u0648\u0627\u0644\u0648\u0635\u0641\u0627\u062a\u0020\u0648\u0627\u0644\u062d\u0631\u0643\u0627\u062a\u0020\u0627\u0644\u064a\u0648\u0645\u064a\u0629\u002e",
  addMedicine: "\u0625\u0636\u0627\u0641\u0629\u0020\u062f\u0648\u0627\u0621",
  editStock: "\u062a\u0639\u062f\u064a\u0644\u0020\u0645\u062e\u0632\u0648\u0646",
  loading: "\u062c\u0627\u0631\u064a\u0020\u062a\u062d\u0645\u064a\u0644\u0020\u0645\u0631\u0643\u0632\u0020\u0627\u0644\u0635\u064a\u062f\u0644\u064a\u0629\u002e\u002e\u002e",
  medicinesTotal: "\u0625\u062c\u0645\u0627\u0644\u064a\u0020\u0627\u0644\u0623\u062f\u0648\u064a\u0629",
  lowStock: "\u0645\u0646\u062e\u0641\u0636\u0629\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646",
  expiring: "\u0642\u0631\u064a\u0628\u0629\u0020\u0627\u0644\u0627\u0646\u062a\u0647\u0627\u0621",
  todayPrescriptions: "\u0648\u0635\u0641\u0627\u062a\u0020\u0627\u0644\u064a\u0648\u0645",
  todayCost: "\u062a\u0643\u0644\u0641\u0629\u0020\u0635\u0631\u0641\u0020\u0627\u0644\u064a\u0648\u0645",
  todayDirect: "\u0635\u0631\u0641\u0020\u0645\u0628\u0627\u0634\u0631\u0020\u0627\u0644\u064a\u0648\u0645",
  lowStockAlerts: "\u062a\u0646\u0628\u064a\u0647\u0627\u062a\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646",
  expiryAlerts: "\u062a\u0646\u0628\u064a\u0647\u0627\u062a\u0020\u0627\u0644\u0627\u0646\u062a\u0647\u0627\u0621",
  expiredAlerts: "\u0623\u062f\u0648\u064a\u0629\u0020\u0645\u0646\u062a\u0647\u064a\u0629",
  filterLow: "\u0645\u0646\u062e\u0641\u0636\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646",
  filterExpiry: "\u0642\u0631\u064a\u0628\u0020\u0627\u0644\u0627\u0646\u062a\u0647\u0627\u0621",
  medicinesCatalog: "\u062f\u0644\u064a\u0644\u0020\u0627\u0644\u0623\u062f\u0648\u064a\u0629",
  medicinesCatalogDesc: "\u0627\u0628\u062d\u062b\u0020\u0648\u0631\u0627\u0642\u0628\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646\u0020\u0628\u0648\u0627\u062c\u0647\u0629\u0020\u0645\u0636\u063a\u0648\u0637\u0629\u0020\u0644\u0644\u0647\u0627\u062a\u0641\u002e",
  searchPlaceholder: "\u0627\u0628\u062d\u062b\u0020\u0628\u0627\u0633\u0645\u0020\u062f\u0648\u0627\u0621\u0020\u0623\u0648\u0020\u062a\u0635\u0646\u064a\u0641",
  categoryLabel: "\u0627\u0644\u062a\u0635\u0646\u064a\u0641",
  resultsPrefix: "\u0639\u0631\u0636",
  pageLabel: "\u0627\u0644\u0635\u0641\u062d\u0629",
  noMedicines: "\u0644\u0627\u0020\u062a\u0648\u062c\u062f\u0020\u0623\u062f\u0648\u064a\u0629\u0020\u0645\u0637\u0627\u0628\u0642\u0629",
  noMedicinesDesc: "\u063a\u064a\u0651\u0631\u0020\u0627\u0644\u0628\u062d\u062b\u0020\u0623\u0648\u0020\u0627\u0644\u0641\u0644\u0627\u062a\u0631\u0020\u0644\u0639\u0631\u0636\u0020\u0628\u064a\u0627\u0646\u0627\u062a\u0020\u0623\u062e\u0631\u0649\u002e",
  registeredDispense: "\u0635\u0631\u0641\u0020\u0644\u0645\u0631\u064a\u0636\u0020\u0645\u0633\u062c\u0644",
  directDispense: "\u0635\u0631\u0641\u0020\u0645\u0628\u0627\u0634\u0631",
  medicineAdmin: "\u0625\u062f\u0627\u0631\u0629\u0020\u062f\u0648\u0627\u0621",
  stockPanel: "\u0627\u0644\u0645\u062e\u0632\u0648\u0646",
  active: "\u0646\u0634\u0637",
  inactive: "\u063a\u064a\u0631\u0020\u0646\u0634\u0637",
  expired: "\u0645\u0646\u062a\u0647\u064a",
  nearExpiry: "\u0642\u0631\u064a\u0628\u0020\u0627\u0644\u0627\u0646\u062a\u0647\u0627\u0621",
  edit: "\u062a\u0639\u062f\u064a\u0644",
  stock: "\u0627\u0644\u0645\u062e\u0632\u0648\u0646",
  alertLimit: "\u062d\u062f\u0020\u0627\u0644\u062a\u0646\u0628\u064a\u0647",
  price: "\u0627\u0644\u0633\u0639\u0631",
  expiryDate: "\u0627\u0644\u0627\u0646\u062a\u0647\u0627\u0621",
  supplier: "\u0627\u0644\u0645\u0648\u0631\u062f",
  openFile: "\u0641\u062a\u062d\u0020\u0627\u0644\u0645\u0644\u0641",
  noCases: "\u0628\u062f\u0648\u0646\u0020\u0645\u0644\u0641\u0020\u0639\u0644\u0627\u062c\u064a",
  patientCases: "\u0645\u0644\u0641\u0627\u062a\u0020\u0639\u0644\u0627\u062c\u064a\u0629",
  loadError: "\u062a\u0639\u0630\u0631\u0020\u062a\u062d\u0645\u064a\u0644\u0020\u0628\u064a\u0627\u0646\u0627\u062a\u0020\u0627\u0644\u0635\u0641\u062d\u0629\u002e",
  requestError: "\u062a\u0639\u0630\u0631\u0020\u062c\u0644\u0628\u0020\u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a\u002e",
  saveError: "\u062a\u0639\u0630\u0631\u0020\u062d\u0641\u0638\u0020\u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a\u002e",
  updateError: "\u062a\u0639\u0630\u0631\u0020\u062a\u062d\u062f\u064a\u062b\u0020\u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a\u002e",
  medicineRequiredTitle: "\u0628\u064a\u0627\u0646\u0627\u062a\u0020\u0627\u0644\u062f\u0648\u0627\u0621\u0020\u0646\u0627\u0642\u0635\u0629",
  medicineRequiredBody: "\u0627\u0633\u0645\u0020\u0627\u0644\u062f\u0648\u0627\u0621\u0020\u0645\u0637\u0644\u0648\u0628\u002e",
  medicineUpdatedTitle: "\u062a\u0645\u0020\u062a\u062d\u062f\u064a\u062b\u0020\u0627\u0644\u062f\u0648\u0627\u0621",
  medicineUpdatedBody: "\u062a\u0645\u0020\u062d\u0641\u0638\u0020\u0627\u0644\u062a\u0639\u062f\u064a\u0644\u0627\u062a\u0020\u0628\u0646\u062c\u0627\u062d\u002e",
  medicineCreatedTitle: "\u062a\u0645\u0020\u0625\u0636\u0627\u0641\u0629\u0020\u0627\u0644\u062f\u0648\u0627\u0621",
  medicineCreatedBody: "\u062a\u0645\u0020\u0625\u0636\u0627\u0641\u0629\u0020\u0627\u0644\u062f\u0648\u0627\u0621\u0020\u0625\u0644\u0649\u0020\u0645\u062e\u0632\u0648\u0646\u0020\u0627\u0644\u0635\u064a\u062f\u0644\u064a\u0629\u002e",
  medicineSaveErrorTitle: "\u062a\u0639\u0630\u0631\u0020\u062d\u0641\u0638\u0020\u0627\u0644\u062f\u0648\u0627\u0621",
  medicineSaveErrorBody: "\u062a\u0639\u0630\u0631\u0020\u062d\u0641\u0638\u0020\u0628\u064a\u0627\u0646\u0627\u062a\u0020\u0627\u0644\u062f\u0648\u0627\u0621\u002e",
  stockRequiredTitle: "\u0628\u064a\u0627\u0646\u0627\u062a\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646\u0020\u0646\u0627\u0642\u0635\u0629",
  stockRequiredBody: "\u0627\u062e\u062a\u0631\u0020\u0627\u0644\u062f\u0648\u0627\u0621\u0020\u0648\u062d\u062f\u062f\u0020\u0627\u0644\u0643\u0645\u064a\u0629\u002e",
  stockUpdatedTitle: "\u062a\u0645\u0020\u062a\u062d\u062f\u064a\u062b\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646",
  stockUpdatedBody: "\u062a\u0645\u0020\u062a\u0633\u062c\u064a\u0644\u0020\u062d\u0631\u0643\u0629\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646\u0020\u0628\u0646\u062c\u0627\u062d\u002e",
  stockUpdateErrorTitle: "\u062a\u0639\u0630\u0631\u0020\u062a\u062d\u062f\u064a\u062b\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646",
  stockUpdateErrorBody: "\u062a\u0639\u0630\u0631\u0020\u062a\u0633\u062c\u064a\u0644\u0020\u062d\u0631\u0643\u0629\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646\u002e",
  patientRequiredTitle: "\u0628\u064a\u0627\u0646\u0627\u062a\u0020\u0627\u0644\u0645\u0631\u064a\u0636\u0020\u0646\u0627\u0642\u0635\u0629",
  patientRequiredBody: "\u0627\u062e\u062a\u0631\u0020\u0627\u0644\u0645\u0631\u064a\u0636\u0020\u0623\u0648\u0644\u064b\u0627\u002e",
  noCasesTitle: "\u0644\u0627\u0020\u064a\u0648\u062c\u062f\u0020\u0645\u0644\u0641\u0020\u0639\u0644\u0627\u062c\u064a",
  noCasesBody: "\u064a\u062c\u0628\u0020\u0641\u062a\u062d\u0020\u0645\u0644\u0641\u0020\u0639\u0644\u0627\u062c\u064a\u0020\u0644\u0644\u0645\u0631\u064a\u0636\u0020\u0642\u0628\u0644\u0020\u0635\u0631\u0641\u0020\u0627\u0644\u0639\u0644\u0627\u062c\u002e",
  caseRequiredTitle: "\u0627\u0644\u062d\u0627\u0644\u0629\u0020\u0645\u0637\u0644\u0648\u0628\u0629",
  caseRequiredBody: "\u0627\u062e\u062a\u0631\u0020\u0627\u0644\u062d\u0627\u0644\u0629\u0020\u0627\u0644\u0645\u0631\u062a\u0628\u0637\u0629\u0020\u0628\u0627\u0644\u0645\u0631\u064a\u0636\u002e",
  medicinesRequiredTitle: "\u0644\u0627\u0020\u062a\u0648\u062c\u062f\u0020\u0623\u062f\u0648\u064a\u0629\u0020\u0645\u062d\u062f\u062f\u0629",
  medicinesRequiredBody: "\u0627\u062e\u062a\u0631\u0020\u062f\u0648\u0627\u0621\u0020\u0648\u0627\u062d\u062f\u064b\u0627\u0020\u0639\u0644\u0649\u0020\u0627\u0644\u0623\u0642\u0644\u002e",
  registeredDispenseTitle: "\u062a\u0645\u0020\u0635\u0631\u0641\u0020\u0627\u0644\u0639\u0644\u0627\u062c",
  registeredDispenseBody: "\u062a\u0645\u0020\u0631\u0628\u0637\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u0628\u0627\u0644\u062d\u0627\u0644\u0629\u0020\u0648\u062a\u062d\u062f\u064a\u062b\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646\u0020\u062a\u0644\u0642\u0627\u0626\u064a\u064b\u0627\u002e",
  registeredDispenseErrorTitle: "\u062a\u0639\u0630\u0631\u0020\u0635\u0631\u0641\u0020\u0627\u0644\u0639\u0644\u0627\u062c",
  registeredDispenseErrorBody: "\u062a\u0639\u0630\u0631\u0020\u0625\u062a\u0645\u0627\u0645\u0020\u0635\u0631\u0641\u0020\u0627\u0644\u0639\u0644\u0627\u062c\u0020\u0644\u0644\u0645\u0631\u064a\u0636\u002e",
  directPatientRequiredTitle: "\u0628\u064a\u0627\u0646\u0627\u062a\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u0646\u0627\u0642\u0635\u0629",
  directPatientRequiredBody: "\u0627\u0633\u0645\u0020\u0627\u0644\u0645\u0631\u064a\u0636\u0020\u0645\u0637\u0644\u0648\u0628\u002e",
  directDispenseTitle: "\u062a\u0645\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u0627\u0644\u0645\u0628\u0627\u0634\u0631",
  directDispenseBody: "\u062a\u0645\u0020\u062a\u0633\u062c\u064a\u0644\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u0627\u0644\u0645\u0628\u0627\u0634\u0631\u0020\u0628\u062f\u0648\u0646\u0020\u0631\u0628\u0637\u0647\u0020\u0628\u0645\u0644\u0641\u0020\u0645\u0631\u064a\u0636\u002e",
  directDispenseErrorTitle: "\u062a\u0639\u0630\u0631\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u0627\u0644\u0645\u0628\u0627\u0634\u0631",
  directDispenseErrorBody: "\u062a\u0639\u0630\u0631\u0020\u062a\u0633\u062c\u064a\u0644\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u0627\u0644\u0645\u0628\u0627\u0634\u0631\u002e",
  medicineStatusEnabled: "\u062a\u0645\u0020\u062a\u0641\u0639\u064a\u0644\u0020\u0627\u0644\u062f\u0648\u0627\u0621",
  medicineStatusDisabled: "\u062a\u0645\u0020\u0625\u064a\u0642\u0627\u0641\u0020\u0627\u0644\u062f\u0648\u0627\u0621",
  medicineStatusBody: "\u062a\u0645\u0020\u062a\u062d\u062f\u064a\u062b\u0020\u062d\u0627\u0644\u0629\u0020\u0627\u0644\u062f\u0648\u0627\u0621\u002e",
  medicineStatusErrorTitle: "\u062a\u0639\u0630\u0631\u0020\u062a\u062d\u062f\u064a\u062b\u0020\u062d\u0627\u0644\u0629\u0020\u0627\u0644\u062f\u0648\u0627\u0621",
  noPermission: "\u0644\u064a\u0633\u0020\u0644\u062f\u064a\u0643\u0020\u0635\u0644\u0627\u062d\u064a\u0629\u0020\u0639\u0631\u0636\u0020\u0648\u062d\u062f\u0629\u0020\u0627\u0644\u0635\u064a\u062f\u0644\u064a\u0629\u002e",
  catalogTitle: "\u062f\u0644\u064a\u0644\u0020\u0627\u0644\u0623\u062f\u0648\u064a\u0629",
  catalogDesc: "\u0627\u0628\u062d\u062b\u0020\u0648\u0631\u0627\u0642\u0628\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646\u0020\u0628\u0648\u0627\u062c\u0647\u0629\u0020\u0645\u0636\u063a\u0648\u0637\u0629\u0020\u0644\u0644\u0647\u0627\u062a\u0641\u002e",
  showResults: "\u0639\u0631\u0636",
  totalLabel: "\u0645\u0646\u0020\u0623\u0635\u0644",
  medicineFormTitleNew: "\u0625\u0636\u0627\u0641\u0629\u0020\u062f\u0648\u0627\u0621",
  medicineFormTitleEdit: "\u062a\u0639\u062f\u064a\u0644\u0020\u062f\u0648\u0627\u0621",
  medicineFormDesc: "\u0623\u062f\u062e\u0644\u0020\u0628\u064a\u0627\u0646\u0627\u062a\u0020\u0627\u0644\u062f\u0648\u0627\u0621\u0020\u0645\u0639\u0020\u0627\u0644\u0633\u0639\u0631\u0020\u0648\u0627\u0644\u0645\u0648\u0631\u062f\u0020\u0648\u062d\u062f\u0020\u0627\u0644\u062a\u0646\u0628\u064a\u0647\u0020\u0648\u062a\u0627\u0631\u064a\u062e\u0020\u0627\u0644\u0627\u0646\u062a\u0647\u0627\u0621\u002e",
  medicineName: "\u0627\u0633\u0645\u0020\u0627\u0644\u062f\u0648\u0627\u0621",
  quantity: "\u0627\u0644\u0643\u0645\u064a\u0629",
  unit: "\u0627\u0644\u0648\u062d\u062f\u0629",
  defaultPrice: "\u0627\u0644\u0633\u0639\u0631\u0020\u0627\u0644\u0627\u0641\u062a\u0631\u0627\u0636\u064a",
  notes: "\u0645\u0644\u0627\u062d\u0638\u0627\u062a",
  saveChanges: "\u062d\u0641\u0638\u0020\u0627\u0644\u062a\u0639\u062f\u064a\u0644",
  cancelEdit: "\u0625\u0644\u063a\u0627\u0621\u0020\u0627\u0644\u062a\u0639\u062f\u064a\u0644",
  saving: "\u062c\u0627\u0631\u064a\u0020\u0627\u0644\u062d\u0641\u0638\u002e\u002e\u002e",
  stockTitle: "\u062a\u062d\u062f\u064a\u062b\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646",
  stockDesc: "\u0633\u062c\u0644\u0020\u062d\u0631\u0643\u0629\u0020\u0645\u062e\u0632\u0648\u0646\u0020\u062c\u062f\u064a\u062f\u0629\u0020\u0628\u0634\u0643\u0644\u0020\u0648\u0627\u0636\u062d\u0020\u0648\u062f\u0648\u0646\u0020\u0627\u0644\u062a\u0623\u062b\u064a\u0631\u0020\u0639\u0644\u0649\u0020\u062d\u0631\u0643\u0627\u062a\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u0627\u0644\u0645\u0628\u0627\u0634\u0631\u0629\u002e",
  movementType: "\u0646\u0648\u0639\u0020\u0627\u0644\u062d\u0631\u0643\u0629",
  adjustmentQuantity: "\u0627\u0644\u0643\u0645\u064a\u0629\u0020\u0627\u0644\u062c\u062f\u064a\u062f\u0629",
  reason: "\u0633\u0628\u0628\u0020\u0627\u0644\u062d\u0631\u0643\u0629",
  selectMedicine: "\u0627\u062e\u062a\u0631\u0020\u0627\u0644\u062f\u0648\u0627\u0621",
  addStock: "\u0625\u0636\u0627\u0641\u0629\u0020\u0645\u062e\u0632\u0648\u0646",
  manualAdjustment: "\u062a\u0639\u062f\u064a\u0644\u0020\u064a\u062f\u0648\u064a",
  saveMovement: "\u062d\u0641\u0638\u0020\u062d\u0631\u0643\u0629\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646",
  registeredTitle: "\u0635\u0631\u0641\u0020\u0639\u0644\u0627\u062c\u0020\u0644\u0645\u0631\u064a\u0636\u0020\u0645\u0633\u062c\u0644",
  registeredDesc: "\u0627\u062e\u062a\u0631\u0020\u0627\u0644\u0645\u0631\u064a\u0636\u0020\u062b\u0645\u0020\u0627\u0644\u062d\u0627\u0644\u0629\u0020\u0648\u0623\u0636\u0641\u0020\u0627\u0644\u0623\u062f\u0648\u064a\u0629\u0020\u0642\u0628\u0644\u0020\u062d\u0641\u0638\u0020\u0627\u0644\u0635\u0631\u0641\u002e",
  patientSearch: "\u0628\u062d\u062b\u0020\u0639\u0646\u0020\u0645\u0631\u064a\u0636",
  caseLabel: "\u0645\u0644\u0641\u0020\u0627\u0644\u0639\u0644\u0627\u062c",
  openPatientFile: "\u0641\u062a\u062d\u0020\u0645\u0644\u0641\u0020\u0627\u0644\u0645\u0631\u064a\u0636",
  addMedicineToPrescription: "\u0625\u0636\u0627\u0641\u0629\u0020\u062f\u0648\u0627\u0621\u0020\u0625\u0644\u0649\u0020\u0627\u0644\u0648\u0635\u0641\u0629",
  createMedicineQuick: "\u0625\u0636\u0627\u0641\u0629\u0020\u062f\u0648\u0627\u0621\u0020\u062c\u062f\u064a\u062f",
  budgetExceeded: "\u062a\u062c\u0627\u0648\u0632\u0020\u0633\u0642\u0641\u0020\u0627\u0644\u0627\u0639\u062a\u0645\u0627\u062f\u0020\u0644\u0627\u0020\u064a\u0645\u0643\u0646\u0020\u0627\u0644\u0635\u0631\u0641",
  saveDispense: "\u062d\u0641\u0638\u0020\u0635\u0631\u0641\u0020\u0627\u0644\u0639\u0644\u0627\u062c",
  directTitle: "\u0635\u0631\u0641\u0020\u0645\u0628\u0627\u0634\u0631",
  directDesc: "\u0633\u062c\u0644\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u0627\u0644\u0645\u0628\u0627\u0634\u0631\u0020\u0644\u0632\u0627\u0626\u0631\u0020\u063a\u064a\u0631\u0020\u0645\u0633\u062c\u0644\u0020\u062f\u0648\u0646\u0020\u0627\u0644\u0631\u0628\u0637\u0020\u0628\u0645\u0644\u0641\u0020\u0645\u0631\u064a\u0636\u002e",
  patientNameLabel: "\u0627\u0633\u0645\u0020\u0627\u0644\u0645\u0631\u064a\u0636",
  patientPhoneLabel: "\u0631\u0642\u0645\u0020\u0627\u0644\u0647\u0627\u062a\u0641",
  ageLabel: "\u0627\u0644\u0639\u0645\u0631",
  diagnosisLabel: "\u0627\u0644\u062a\u0634\u062e\u064a\u0635\u0020\u002f\u0020\u0633\u0628\u0628\u0020\u0627\u0644\u0635\u0631\u0641",
  addMedicineToDirect: "\u0625\u0636\u0627\u0641\u0629\u0020\u062f\u0648\u0627\u0621\u0020\u0625\u0644\u0649\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u0627\u0644\u0645\u0628\u0627\u0634\u0631",
  saveDirectDispense: "\u062d\u0641\u0638\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u0627\u0644\u0645\u0628\u0627\u0634\u0631",
  latestPrescriptions: "\u0648\u0635\u0641\u0627\u062a\u0020\u0627\u0644\u064a\u0648\u0645",
  latestPrescriptionsDesc: "\u0627\u0644\u0648\u0635\u0641\u0627\u062a\u0020\u0627\u0644\u0645\u0631\u062a\u0628\u0637\u0629\u0020\u0628\u0645\u0644\u0641\u0627\u062a\u0020\u0627\u0644\u0645\u0631\u0636\u0649\u002e",
  noLatestPrescriptions: "\u0644\u0627\u0020\u062a\u0648\u062c\u062f\u0020\u0648\u0635\u0641\u0627\u062a\u0020\u0644\u0647\u0630\u0627\u0020\u0627\u0644\u064a\u0648\u0645",
  noLatestPrescriptionsDesc: "\u0633\u062a\u0638\u0647\u0631\u0020\u0647\u0646\u0627\u0020\u0648\u0635\u0641\u0627\u062a\u0020\u0627\u0644\u0645\u0631\u0636\u0649\u0020\u0627\u0644\u0645\u0633\u062c\u0644\u064a\u0646\u0020\u0628\u0639\u062f\u0020\u0627\u0644\u0635\u0631\u0641\u002e",
  noDiagnosis: "\u0628\u062f\u0648\u0646\u0020\u062a\u0634\u062e\u064a\u0635",
  latestDirectDispense: "\u0627\u0644\u0635\u0631\u0641\u0020\u0627\u0644\u0645\u0628\u0627\u0634\u0631\u0020\u0627\u0644\u064a\u0648\u0645",
  latestDirectDispenseDesc: "\u0633\u062c\u0644\u0020\u0623\u062e\u0631\u0020\u0639\u0645\u0644\u064a\u0627\u062a\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u063a\u064a\u0631\u0020\u0627\u0644\u0645\u0631\u062a\u0628\u0637\u0629\u0020\u0628\u0645\u0644\u0641\u0020\u0645\u0631\u064a\u0636\u002e",
  noLatestDirectDispense: "\u0644\u0627\u0020\u064a\u0648\u062c\u062f\u0020\u0635\u0631\u0641\u0020\u0645\u0628\u0627\u0634\u0631\u0020\u0627\u0644\u064a\u0648\u0645",
  noLatestDirectDispenseDesc: "\u0633\u062a\u0638\u0647\u0631\u0020\u0647\u0646\u0627\u0020\u0639\u0645\u0644\u064a\u0627\u062a\u0020\u0627\u0644\u0635\u0631\u0641\u0020\u0627\u0644\u0645\u0628\u0627\u0634\u0631\u0020\u0628\u0639\u062f\u0020\u062a\u0633\u062c\u064a\u0644\u0647\u0627\u002e",
  latestMovements: "\u0622\u062e\u0631\u0020\u062d\u0631\u0643\u0627\u062a\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646",
  latestMovementsDesc: "\u062a\u0638\u0647\u0631\u0020\u0625\u0636\u0627\u0641\u0627\u062a\u0020\u0648\u062a\u0639\u062f\u064a\u0644\u0627\u062a\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646\u0020\u0627\u0644\u0623\u062e\u064a\u0631\u0629\u002e",
  noLatestMovements: "\u0644\u0627\u0020\u062a\u0648\u062c\u062f\u0020\u062d\u0631\u0643\u0627\u062a\u0020\u0645\u062e\u0632\u0648\u0646",
  noLatestMovementsDesc: "\u0633\u062a\u0638\u0647\u0631\u0020\u0647\u0646\u0627\u0020\u062d\u0631\u0643\u0627\u062a\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646\u0020\u0628\u0639\u062f\u0020\u0623\u0648\u0644\u0020\u062d\u0631\u0643\u0629\u002e",
  remove: "\u0625\u0632\u0627\u0644\u0629",
  exceedsStock: "\u0627\u0644\u0643\u0645\u064a\u0629\u0020\u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629\u0020\u0623\u0643\u0628\u0631\u0020\u0645\u0646\u0020\u0627\u0644\u0645\u062a\u0627\u062d\u0020\u0641\u064a\u0020\u0627\u0644\u0645\u062e\u0632\u0648\u0646\u002e",
  dosage: "\u0627\u0644\u062c\u0631\u0639\u0629",
  duration: "\u0645\u062f\u0629\u0020\u0627\u0644\u0627\u0633\u062a\u062e\u062f\u0627\u0645",
  instructions: "\u0627\u0644\u062a\u0639\u0644\u064a\u0645\u0627\u062a",
  total: "\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a",
  selectedCaseBudget: "\u0631\u0635\u064a\u062f\u0020\u0627\u0639\u062a\u0645\u0627\u062f\u0020\u0627\u0644\u062d\u0627\u0644\u0629",
  budgetExceededShort: "\u062a\u062c\u0627\u0648\u0632\u0020\u0627\u0644\u0633\u0642\u0641",
  exhausted: "\u0645\u0633\u062a\u0646\u0641\u062f",
  withinLimit: "\u0636\u0645\u0646\u0020\u0627\u0644\u062d\u062f",
  approvedAmountLabel: "\u0627\u0644\u0627\u0639\u062a\u0645\u0627\u062f",
  spentAmountLabel: "\u0627\u0644\u0645\u0635\u0631\u0648\u0641",
  remainingAmountLabel: "\u0627\u0644\u0645\u062a\u0628\u0642\u064a",
  draftPrescriptionTotal: "\u0625\u062c\u0645\u0627\u0644\u064a\u0020\u0627\u0644\u0648\u0635\u0641\u0629\u0020\u0627\u0644\u062d\u0627\u0644\u064a\u0629",
  budgetExceededDetail: "\u0625\u062c\u0645\u0627\u0644\u064a\u0020\u0627\u0644\u0648\u0635\u0641\u0629\u0020\u0627\u0644\u062d\u0627\u0644\u064a\u0629\u0020\u064a\u062a\u062c\u0627\u0648\u0632\u0020\u0627\u0644\u0631\u0635\u064a\u062f\u0020\u0627\u0644\u0645\u062a\u0628\u0642\u064a\u002e\u0020\u0631\u0627\u062c\u0639\u0020\u0627\u0644\u0643\u0645\u064a\u0627\u062a\u0020\u0623\u0648\u0020\u0637\u0644\u0628\u0020\u0627\u0639\u062a\u0645\u0627\u062f\u064b\u0627\u0020\u0625\u0636\u0627\u0641\u064a\u064b\u0627\u002e",
  remainingAfterDraft: "\u0627\u0644\u0631\u0635\u064a\u062f\u0020\u0628\u0639\u062f\u0020\u0647\u0630\u0627\u0020\u0627\u0644\u0635\u0631\u0641",
} as const;

export default function PharmacyPage() {
  const toast = useToast();
  const { user } = useCurrentUser();
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [medicines, setMedicines] = useState<MedicineRecord[]>([]);
  const [medicineCatalog, setMedicineCatalog] = useState<MedicineRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [movements, setMovements] = useState<StockMovementRecord[]>([]);
  const [directDispenses, setDirectDispenses] = useState<DirectDispenseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activePanel, setActivePanel] = useState<ActionPanel>("registered");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [showExpiringOnly, setShowExpiringOnly] = useState(false);
  const [medicinePage, setMedicinePage] = useState(1);
  const [movementPage, setMovementPage] = useState(1);
  const [medicinesMeta, setMedicinesMeta] = useState<PaginationMeta>({
    page: 1,
    take: MEDICINES_PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [movementsMeta, setMovementsMeta] = useState<PaginationMeta>({
    page: 1,
    take: MOVEMENTS_PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [categoriesMeta, setCategoriesMeta] = useState<string[]>([]);
  const [medicineForm, setMedicineForm] = useState(defaultMedicineForm);
  const [editingMedicineId, setEditingMedicineId] = useState<number | null>(null);
  const [stockForm, setStockForm] = useState(defaultStockForm);
  const [directForm, setDirectForm] = useState(defaultDirectDispenseForm);
  const [registeredForm, setRegisteredForm] = useState(defaultRegisteredDispense);
  const [selectedDirectMedicines, setSelectedDirectMedicines] = useState<Record<number, SelectedMedicineDraft>>({});
  const [selectedRegisteredMedicines, setSelectedRegisteredMedicines] = useState<Record<number, SelectedMedicineDraft>>({});

  const updateSearch = (value: string) => {
    setSearch(value);
    setMedicinePage(1);
  };

  const updateCategoryFilter = (value: string) => {
    setCategoryFilter(value);
    setMedicinePage(1);
  };

  const updateShowLowStockOnly = (value: boolean) => {
    setShowLowStockOnly(value);
    setMedicinePage(1);
  };

  const updateShowExpiringOnly = (value: boolean) => {
    setShowExpiringOnly(value);
    setMedicinePage(1);
  };

  const canView = !!user && canUserPerform(user, "pharmacy", "read");
  const canCreate = !!user && canUserPerform(user, "pharmacy", "create");
  const canEdit = !!user && canUserPerform(user, "pharmacy", "update");
  const canDispense = canCreate;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);

    return () => window.clearTimeout(timer);
  }, [search]);

  const patientOptions = useMemo<SmartSelectOption[]>(
    () =>
      patients.map((patient) => ({
        value: String(patient.id),
        label: patient.fullName,
        description: [
          patient.phone || "",
          (patient.cases?.length ?? 0) > 0
            ? `${PH_TEXT.patientCases}: ${patient.cases?.length ?? 0}`
            : PH_TEXT.noCases,
        ]
          .filter(Boolean)
          .join(" - "),
      })),
    [patients],
  );

  const selectedPatient = useMemo(
    () => patients.find((item) => String(item.id) === registeredForm.patientId) ?? null,
    [patients, registeredForm.patientId],
  );

  const selectedCase = useMemo(
    () =>
      selectedPatient?.cases?.find((item) => String(item.id) === registeredForm.caseId) ?? null,
    [selectedPatient, registeredForm.caseId],
  );

  // --- Budget tracking for registered dispense ---
  const draftTotal = useMemo(
    () =>
      Object.values(selectedRegisteredMedicines).reduce((sum, draft) => {
        const qty = Number(draft.quantity || 0);
        const price = Number(draft.unitPrice || 0);
        return sum + qty * price;
      }, 0),
    [selectedRegisteredMedicines],
  );

  const budgetExceeded = useMemo(() => {
    if (!selectedCase) return false;
    const remaining = Number(selectedCase.remainingAmount || 0);
    return draftTotal > 0 && draftTotal > remaining;
  }, [selectedCase, draftTotal]);

  const medicineOptions = useMemo<SmartSelectOption[]>(
    () =>
      medicineCatalog
        .filter((item) => item.active)
        .map((item) => ({
          value: String(item.id),
          label: item.name,
          description: `${item.unit || PH_TEXT.unit} - ${PH_TEXT.stock} ${item.stockQuantity}`,
          metadata: {
            defaultPrice: item.defaultPrice,
            stockQuantity: item.stockQuantity,
            unit: item.unit,
            category: item.category,
            supplier: item.supplier,
          },
        })),
    [medicineCatalog],
  );

  const categories = useMemo(() => categoriesMeta, [categoriesMeta]);

  const lowStockMedicines = useMemo(
    () => medicineCatalog.filter((item) => item.stockQuantity <= item.minStockAlert),
    [medicineCatalog],
  );

  const expiringMedicines = useMemo(
    () => medicineCatalog.filter((item) => isExpiringSoon(item.expiryDate)),
    [medicineCatalog],
  );

  const expiredMedicines = useMemo(
    () => medicineCatalog.filter((item) => isExpired(item.expiryDate)),
    [medicineCatalog],
  );

  const filteredMedicines = medicines;

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayPrescriptions = useMemo(
    () => prescriptions.filter((item) => item.createdAt.slice(0, 10) === todayKey),
    [prescriptions, todayKey],
  );
  const todayDirectDispenses = useMemo(
    () => directDispenses.filter((item) => item.dispensedAt.slice(0, 10) === todayKey),
    [directDispenses, todayKey],
  );
  const todayPrescriptionCost = useMemo(
    () =>
      todayPrescriptions.reduce(
        (sum, prescription) =>
          sum +
          (prescription.items ?? []).reduce((itemsSum, item) => itemsSum + Number(item.total || 0), 0),
        0,
      ),
    [todayPrescriptions],
  );
  const workspaceQueryState = useMemo(
    () => ({
      medicinePage,
      movementPage,
      debouncedSearch,
      categoryFilter,
      showLowStockOnly,
      showExpiringOnly,
    }),
    [categoryFilter, debouncedSearch, medicinePage, movementPage, showExpiringOnly, showLowStockOnly],
  );

  const loadWorkspace = useCallback(
    async (
      options?: {
        includePatients?: boolean;
        includeCatalog?: boolean;
        includeRecords?: boolean;
        includeMovements?: boolean;
        includeMedicines?: boolean;
      },
      queryState?: {
        medicinePage: number;
        movementPage: number;
        debouncedSearch: string;
        categoryFilter: string;
        showLowStockOnly: boolean;
        showExpiringOnly: boolean;
      },
    ) => {
      const currentQueryState = queryState ?? workspaceQueryState;
    const {
      includePatients = false,
      includeCatalog = false,
      includeRecords = false,
      includeMovements = false,
      includeMedicines = false,
    } = options ?? {};

    setLoading(true);
    setError("");

    try {
      const medicinesQuery = new URLSearchParams({
        page: String(currentQueryState.medicinePage),
        take: String(MEDICINES_PAGE_SIZE),
      });
      if (currentQueryState.debouncedSearch) medicinesQuery.set("q", currentQueryState.debouncedSearch);
      if (currentQueryState.categoryFilter !== "all") medicinesQuery.set("category", currentQueryState.categoryFilter);
      if (currentQueryState.showLowStockOnly) medicinesQuery.set("lowStock", "1");
      if (currentQueryState.showExpiringOnly) medicinesQuery.set("expiring", "1");

      const [nextPatients, medicinesPayload, catalogPayload, prescriptionsPayload, movementsPayload, directPayload] =
        await Promise.all([
          includePatients ? fetchPatients() : Promise.resolve(null),
          includeMedicines ? fetchJson<MedicinesPayload>(`/api/pharmacy/medicines?${medicinesQuery.toString()}`) : Promise.resolve(null),
          includeCatalog ? fetchJson<MedicinesPayload>("/api/pharmacy/medicines?forOptions=1&activeOnly=1&take=200") : Promise.resolve(null),
          includeRecords ? fetchJson<PrescriptionsPayload>("/api/pharmacy/prescriptions?page=1&take=12") : Promise.resolve(null),
          includeMovements ? fetchJson<MovementsPayload>(`/api/pharmacy/stock-movements?page=${currentQueryState.movementPage}&take=${MOVEMENTS_PAGE_SIZE}`) : Promise.resolve(null),
          includeRecords ? fetchJson<DirectDispensesPayload>("/api/pharmacy/direct-dispense?page=1&take=12") : Promise.resolve(null),
        ]);

      if (nextPatients) {
        setPatients(nextPatients);
      }
      if (medicinesPayload) {
        setMedicines(medicinesPayload.data ?? []);
        setMedicinesMeta((current) => ({
          page: medicinesPayload.meta?.page ?? current.page,
          take: medicinesPayload.meta?.take ?? current.take,
          total: medicinesPayload.meta?.total ?? current.total,
          totalPages: medicinesPayload.meta?.totalPages ?? current.totalPages,
        }));
        setCategoriesMeta(medicinesPayload.meta?.categories ?? []);
      }
      if (catalogPayload) {
        setMedicineCatalog(catalogPayload.data ?? []);
      }
      if (prescriptionsPayload) {
        setPrescriptions(prescriptionsPayload.data ?? []);
      }
      if (movementsPayload) {
        setMovements(movementsPayload.data ?? []);
        setMovementsMeta((current) => ({
          page: movementsPayload.meta?.page ?? current.page,
          take: movementsPayload.meta?.take ?? current.take,
          total: movementsPayload.meta?.total ?? current.total,
          totalPages: movementsPayload.meta?.totalPages ?? current.totalPages,
        }));
      }
      if (directPayload) {
        setDirectDispenses(directPayload.data ?? []);
      }
    } catch (loadFailure) {
      setError(loadFailure instanceof Error ? loadFailure.message : PH_TEXT.loadError);
    } finally {
      setLoading(false);
    }
    },
    [workspaceQueryState],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadWorkspace(
        {
          includePatients: true,
          includeCatalog: true,
          includeRecords: true,
          includeMovements: true,
          includeMedicines: true,
        },
        workspaceQueryState,
      );
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadWorkspace, workspaceQueryState]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadWorkspace({ includeMedicines: true }, workspaceQueryState);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [categoryFilter, debouncedSearch, loadWorkspace, medicinePage, showExpiringOnly, showLowStockOnly, workspaceQueryState]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadWorkspace({ includeMovements: true }, workspaceQueryState);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadWorkspace, movementPage, workspaceQueryState]);

  function resetMedicineForm() {
    setMedicineForm(defaultMedicineForm);
    setEditingMedicineId(null);
  }

  function resetDispenseForms() {
    setRegisteredForm(defaultRegisteredDispense);
    setDirectForm(defaultDirectDispenseForm);
    setSelectedRegisteredMedicines({});
    setSelectedDirectMedicines({});
  }

  function addMedicineDraft(
    setter: Dispatch<SetStateAction<Record<number, SelectedMedicineDraft>>>,
    option?: SmartSelectOption,
  ) {
    if (!option) {
      return;
    }

    const medicineId = Number(option.value);
    if (!medicineId) {
      return;
    }

    setter((current) => {
      if (current[medicineId]) {
        return current;
      }

      return {
        ...current,
        [medicineId]: {
          medicineId,
          quantity: "1",
          unitPrice: String(option.metadata?.defaultPrice ?? 0),
          dosage: "",
          duration: "",
          instructions: "",
        },
      };
    });
  }

  function updateMedicineDraft(
    setter: Dispatch<SetStateAction<Record<number, SelectedMedicineDraft>>>,
    medicineId: number,
    field: keyof SelectedMedicineDraft,
    value: string,
  ) {
    setter((current) => ({
      ...current,
      [medicineId]: {
        ...current[medicineId],
        [field]: value,
      },
    }));
  }

  function removeMedicineDraft(
    setter: Dispatch<SetStateAction<Record<number, SelectedMedicineDraft>>>,
    medicineId: number,
  ) {
    setter((current) => {
      const next = { ...current };
      delete next[medicineId];
      return next;
    });
  }

  async function createMedicineOption(values: Record<string, string>) {
    const payload = await postJson<{ data?: MedicineRecord }>("/api/pharmacy/medicines", {
      name: values.name,
      category: values.category,
      unit: values.unit,
      defaultPrice: values.defaultPrice,
      stockQuantity: values.stockQuantity,
      minStockAlert: values.minStockAlert,
      expiryDate: values.expiryDate,
      supplier: values.supplier,
      notes: values.notes,
    });

    const medicine = payload.data;
    if (!medicine) {
      return null;
    }

    setMedicines((current) => [...current, medicine].sort((a, b) => a.name.localeCompare(b.name, "ar")));

    return {
      value: String(medicine.id),
      label: medicine.name,
      description: `${medicine.unit || PH_TEXT.unit} - ${PH_TEXT.stock} ${medicine.stockQuantity}`,
      metadata: {
        defaultPrice: medicine.defaultPrice,
        stockQuantity: medicine.stockQuantity,
        unit: medicine.unit,
        category: medicine.category,
        supplier: medicine.supplier,
      },
    } satisfies SmartSelectOption;
  }

  async function handleSaveMedicine() {
    if (!medicineForm.name.trim()) {
      toast.error(PH_TEXT.medicineRequiredTitle, PH_TEXT.medicineRequiredBody);
      return;
    }

    setSaving(true);
    try {
      if (editingMedicineId) {
        await putJson(`/api/pharmacy/medicines/${editingMedicineId}`, {
          name: medicineForm.name,
          category: medicineForm.category,
          unit: medicineForm.unit,
          defaultPrice: medicineForm.defaultPrice,
          minStockAlert: medicineForm.minStockAlert,
          expiryDate: medicineForm.expiryDate,
          supplier: medicineForm.supplier,
          notes: medicineForm.notes,
          active: medicineForm.active,
        });
        toast.success(PH_TEXT.medicineUpdatedTitle, PH_TEXT.medicineUpdatedBody);
      } else {
        await postJson("/api/pharmacy/medicines", {
          name: medicineForm.name,
          category: medicineForm.category,
          unit: medicineForm.unit,
          defaultPrice: medicineForm.defaultPrice,
          stockQuantity: medicineForm.stockQuantity,
          minStockAlert: medicineForm.minStockAlert,
          expiryDate: medicineForm.expiryDate,
          supplier: medicineForm.supplier,
          notes: medicineForm.notes,
        });
        toast.success(PH_TEXT.medicineCreatedTitle, PH_TEXT.medicineCreatedBody);
      }

      resetMedicineForm();
      await loadWorkspace(
        { includeCatalog: true, includeRecords: true, includeMovements: true, includeMedicines: true },
        workspaceQueryState,
      );
    } catch (submitError) {
      toast.error(
        PH_TEXT.medicineSaveErrorTitle,
        submitError instanceof Error ? submitError.message : PH_TEXT.medicineSaveErrorBody,
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStockAdjustment() {
    if (!stockForm.medicineId || !stockForm.quantity) {
      toast.error(PH_TEXT.stockRequiredTitle, PH_TEXT.stockRequiredBody);
      return;
    }

    setSaving(true);
    try {
      await postJson("/api/pharmacy/stock-movements", {
        medicineId: Number(stockForm.medicineId),
        type: stockForm.type,
        quantity: Number(stockForm.quantity),
        reason: stockForm.reason,
      });
      setStockForm(defaultStockForm);
      toast.success(PH_TEXT.stockUpdatedTitle, PH_TEXT.stockUpdatedBody);
      await loadWorkspace(
        { includeCatalog: true, includeRecords: true, includeMovements: true, includeMedicines: true },
        workspaceQueryState,
      );
    } catch (submitError) {
      toast.error(
        PH_TEXT.stockUpdateErrorTitle,
        submitError instanceof Error ? submitError.message : PH_TEXT.stockUpdateErrorBody,
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRegisteredDispense() {
    if (!selectedPatient) {
      toast.error(PH_TEXT.patientRequiredTitle, PH_TEXT.patientRequiredBody);
      return;
    }

    if (!selectedPatient.cases || selectedPatient.cases.length === 0) {
      toast.error(PH_TEXT.noCasesTitle, PH_TEXT.noCasesBody);
      return;
    }

    if (!selectedCase) {
      toast.error(PH_TEXT.caseRequiredTitle, PH_TEXT.caseRequiredBody);
      return;
    }

    const rows = Object.values(selectedRegisteredMedicines);
    if (rows.length === 0) {
      toast.error(PH_TEXT.medicinesRequiredTitle, PH_TEXT.medicinesRequiredBody);
      return;
    }

    setSaving(true);
    try {
      await postJson("/api/pharmacy/prescriptions", {
        caseId: selectedCase.id,
        patientId: selectedPatient.id,
        doctorName: selectedCase.doctor || null,
        diagnosis: selectedCase.disease?.name || selectedCase.caseType || null,
        notes: `صرف علاج من مركز الصيدلية للمريض ${selectedPatient.fullName}`,
        items: rows.map((row) => {
          const medicine = medicines.find((item) => item.id === row.medicineId);
          const quantity = Number(row.quantity || 1);
          const unitPrice = Number(row.unitPrice || 0);
          return {
            medicineId: row.medicineId,
            medicineName: medicine?.name || `دواء #${row.medicineId}`,
            quantity,
            unitPrice,
            total: quantity * unitPrice,
            dosage: row.dosage,
            duration: row.duration,
            instructions: row.instructions,
          };
        }),
      });

      toast.success(PH_TEXT.registeredDispenseTitle, PH_TEXT.registeredDispenseBody);
      resetDispenseForms();
      await loadWorkspace(
        { includeCatalog: true, includeRecords: true, includeMovements: true, includeMedicines: true },
        workspaceQueryState,
      );
    } catch (submitError) {
      toast.error(
        PH_TEXT.registeredDispenseErrorTitle,
        submitError instanceof Error ? submitError.message : PH_TEXT.registeredDispenseErrorBody,
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDirectDispense() {
    if (!directForm.patientName.trim()) {
      toast.error(PH_TEXT.directPatientRequiredTitle, PH_TEXT.directPatientRequiredBody);
      return;
    }

    const rows = Object.values(selectedDirectMedicines);
    if (rows.length === 0) {
      toast.error(PH_TEXT.medicinesRequiredTitle, PH_TEXT.medicinesRequiredBody);
      return;
    }

    setSaving(true);
    try {
      await postJson("/api/pharmacy/direct-dispense", {
        patientName: directForm.patientName,
        patientPhone: directForm.patientPhone,
        age: directForm.age,
        diagnosis: directForm.diagnosis,
        notes: directForm.notes,
        items: rows.map((row) => {
          const medicine = medicines.find((item) => item.id === row.medicineId);
          const quantity = Number(row.quantity || 1);
          const unitPrice = Number(row.unitPrice || 0);
          return {
            medicineId: row.medicineId,
            medicineName: medicine?.name || `دواء #${row.medicineId}`,
            quantity,
            unitPrice,
            total: quantity * unitPrice,
          };
        }),
      });

      toast.success(PH_TEXT.directDispenseTitle, PH_TEXT.directDispenseBody);
      resetDispenseForms();
      await loadWorkspace(
        { includeCatalog: true, includeRecords: true, includeMovements: true, includeMedicines: true },
        workspaceQueryState,
      );
    } catch (submitError) {
      toast.error(
        PH_TEXT.directDispenseErrorTitle,
        submitError instanceof Error ? submitError.message : PH_TEXT.directDispenseErrorBody,
      );
    } finally {
      setSaving(false);
    }
  }

  function handleEditMedicine(medicine: MedicineRecord) {
    setEditingMedicineId(medicine.id);
    setActivePanel("medicine");
    setMedicineForm({
      name: medicine.name,
      category: medicine.category || "",
      unit: medicine.unit || "",
      defaultPrice: String(medicine.defaultPrice || 0),
      stockQuantity: String(medicine.stockQuantity || 0),
      minStockAlert: String(medicine.minStockAlert || 0),
      expiryDate: medicine.expiryDate ? medicine.expiryDate.slice(0, 10) : "",
      supplier: medicine.supplier || "",
      notes: medicine.notes || "",
      active: medicine.active,
    });
  }

  function handleOpenStockPanel(medicine: MedicineRecord) {
    setActivePanel("stock");
    setStockForm({
      medicineId: String(medicine.id),
      type: "IN",
      quantity: "",
      reason: "",
    });
  }

  async function handleToggleMedicine(medicine: MedicineRecord) {
    setSaving(true);
    try {
      await putJson(`/api/pharmacy/medicines/${medicine.id}`, {
        active: !medicine.active,
        name: medicine.name,
        category: medicine.category,
        unit: medicine.unit,
        defaultPrice: medicine.defaultPrice,
        minStockAlert: medicine.minStockAlert,
        expiryDate: medicine.expiryDate ? medicine.expiryDate.slice(0, 10) : "",
        supplier: medicine.supplier,
        notes: medicine.notes,
      });
      toast.success(
        medicine.active ? PH_TEXT.medicineStatusDisabled : PH_TEXT.medicineStatusEnabled,
        `${PH_TEXT.medicineStatusBody} ${medicine.name}.`,
      );
      await loadWorkspace(
        { includeCatalog: true, includeRecords: true, includeMovements: true, includeMedicines: true },
        workspaceQueryState,
      );
    } catch (submitError) {
      toast.error(
        PH_TEXT.medicineStatusErrorTitle,
        submitError instanceof Error ? submitError.message : PH_TEXT.updateError,
      );
    } finally {
      setSaving(false);
    }
  }

  if (!canView) {
    return (
      <ProtectedPage section="pharmacy">
        <div className="mx-auto max-w-7xl px-4 py-6">
          <ErrorBanner message={PH_TEXT.noPermission} />
        </div>
      </ProtectedPage>
    );
  }

  return (
    <ProtectedPage section="pharmacy">
      <div className="page-shell space-y-3">
        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-black md:text-3xl">{PH_TEXT.title}</h1>
            <p className="mt-1 text-xs text-[var(--text-muted)] compact-clamp-1">{PH_TEXT.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {canCreate ? (
              <button
                type="button"
                onClick={() => {
                  resetMedicineForm();
                  setActivePanel("medicine");
                }}
                className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950"
              >
                {PH_TEXT.addMedicine}
              </button>
            ) : null}
            {canEdit ? (
              <button
                type="button"
                onClick={() => setActivePanel("stock")}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-black"
              >
                {PH_TEXT.editStock}
              </button>
            ) : null}
          </div>
        </section>

        {error ? <ErrorBanner message={error} /> : null}

        {loading ? (
          <div className="space-y-4 animate-in fade-in duration-200">
            <DashboardSkeleton />
            <TableSkeleton rows={6} cols={5} />
          </div>
        ) : (
          <>
            <section className="grid grid-cols-2 gap-2 sm:grid-cols-2 xl:grid-cols-6">
              <MetricCard title={PH_TEXT.medicinesTotal} value={String(medicines.length)} />
              <MetricCard title={PH_TEXT.lowStock} value={String(lowStockMedicines.length)} tone="warning" />
              <MetricCard title={PH_TEXT.expiring} value={String(expiringMedicines.length)} tone="warning" />
              <MetricCard title={PH_TEXT.todayPrescriptions} value={String(todayPrescriptions.length)} />
              <MetricCard title={PH_TEXT.todayCost} value={formatCurrency(todayPrescriptionCost)} />
              <MetricCard title={PH_TEXT.todayDirect} value={String(todayDirectDispenses.length)} tone="danger" />
            </section>

            <section className="grid gap-4 xl:grid-cols-3">
              <AlertPanel
                title={PH_TEXT.lowStockAlerts}
                tone={lowStockMedicines.length > 0 ? "warning" : "neutral"}
                items={lowStockMedicines.slice(0, 4).map((item) => ({
                  key: item.id,
                  title: item.name,
                  text: `${PH_TEXT.stock} ${item.stockQuantity} - ${PH_TEXT.alertLimit} ${item.minStockAlert}`,
                }))}
                emptyText="لا توجد أدوية منخفضة المخزون."
              />
              <AlertPanel
                title={PH_TEXT.expiryAlerts}
                tone={expiringMedicines.length > 0 ? "warning" : "neutral"}
                items={expiringMedicines.slice(0, 4).map((item) => ({
                  key: item.id,
                  title: item.name,
                  text: item.expiryDate ? `ينتهي في ${formatDate(item.expiryDate)}` : "بدون تاريخ انتهاء",
                }))}
                emptyText="لا توجد أدوية قريبة الانتهاء."
              />
              <AlertPanel
                title={PH_TEXT.expiredAlerts}
                tone={expiredMedicines.length > 0 ? "danger" : "neutral"}
                items={expiredMedicines.slice(0, 4).map((item) => ({
                  key: item.id,
                  title: item.name,
                  text: item.expiryDate ? `انتهى في ${formatDate(item.expiryDate)}` : "منتهي",
                }))}
                emptyText="لا توجد أدوية منتهية الصلاحية."
              />
            </section>

            <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
              <div className="glass-panel p-4 sm:p-5 lg:p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h2 className="text-lg font-black sm:text-2xl">{PH_TEXT.catalogTitle}</h2>
                    <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{PH_TEXT.catalogDesc}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <FilterChip
                      active={showLowStockOnly}
                      onClick={() => updateShowLowStockOnly(!showLowStockOnly)}
                    >
                      {PH_TEXT.filterLow}
                    </FilterChip>
                    <FilterChip
                      active={showExpiringOnly}
                      onClick={() => updateShowExpiringOnly(!showExpiringOnly)}
                    >
                      {PH_TEXT.filterExpiry}
                    </FilterChip>
                  </div>
                </div>

                <div className="mt-5">
                  <SmartFilterBar
                    searchQuery={search}
                    onSearchChange={updateSearch}
                    searchPlaceholder={PH_TEXT.searchPlaceholder}
                    filters={[
                      {
                        key: "category",
                        label: PH_TEXT.categoryLabel,
                        value: categoryFilter,
                        onChange: updateCategoryFilter,
                        options: categories.map((cat) => ({ value: cat, label: cat })),
                      },
                    ]}
                  />
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm text-[var(--muted)]">
                  <span>
                    {PH_TEXT.showResults} <span className="font-black text-[var(--text)]">{filteredMedicines.length}</span> {PH_TEXT.totalLabel}{" "}
                    <span className="font-black text-[var(--text)]">{medicinesMeta.total}</span>
                  </span>
                  <span>
                    {PH_TEXT.pageLabel} <span className="font-black text-[var(--text)]">{medicinesMeta.page}</span> /{" "}
                    <span className="font-black text-[var(--text)]">{medicinesMeta.totalPages}</span>
                  </span>
                </div>

                {filteredMedicines.length === 0 ? (
                  <div className="mt-5">
                    <EmptyState
                      title={PH_TEXT.noMedicines}
                      description={PH_TEXT.noMedicinesDesc}
                    />
                  </div>
                ) : (
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    {filteredMedicines.map((medicine) => (
                      <MedicineCard
                        key={medicine.id}
                        medicine={medicine}
                        canEdit={canEdit}
                        saving={saving}
                        onEdit={() => handleEditMedicine(medicine)}
                        onStock={() => handleOpenStockPanel(medicine)}
                        onToggle={() => void handleToggleMedicine(medicine)}
                      />
                    ))}
                  </div>
                )}
                <PaginationControls
                  page={medicinesMeta.page}
                  totalPages={medicinesMeta.totalPages}
                  totalItems={medicinesMeta.total}
                  rangeStart={medicinesMeta.total === 0 ? 0 : (medicinesMeta.page - 1) * medicinesMeta.take + 1}
                  rangeEnd={Math.min(medicinesMeta.page * medicinesMeta.take, medicinesMeta.total)}
                  onPageChange={setMedicinePage}
                  onNext={() => setMedicinePage((current) => Math.min(current + 1, medicinesMeta.totalPages))}
                  onPrevious={() => setMedicinePage((current) => Math.max(current - 1, 1))}
                />
              </div>

              <div className="glass-panel p-4 sm:p-5 lg:p-6">
                <div className="flex flex-wrap gap-2">
                  <ActionButton active={activePanel === "registered"} onClick={() => setActivePanel("registered")}>
                    {PH_TEXT.registeredDispense}
                  </ActionButton>
                  <ActionButton active={activePanel === "direct"} onClick={() => setActivePanel("direct")}>
                    {PH_TEXT.directDispense}
                  </ActionButton>
                  <ActionButton active={activePanel === "medicine"} onClick={() => setActivePanel("medicine")}>
                    {PH_TEXT.medicineAdmin}
                  </ActionButton>
                  <ActionButton active={activePanel === "stock"} onClick={() => setActivePanel("stock")}>
                    {PH_TEXT.stockPanel}
                  </ActionButton>
                </div>

                {activePanel === "medicine" ? (
                  <div className="mt-5 space-y-5">
                    <div>
                      <h2 className="text-2xl font-black">{editingMedicineId ? PH_TEXT.medicineFormTitleEdit : PH_TEXT.medicineFormTitleNew}</h2>
                      <p className="mt-2 text-sm text-[var(--muted)]">{PH_TEXT.medicineFormDesc}</p>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <Field label={PH_TEXT.medicineName}>
                        <input value={medicineForm.name} onChange={(event) => setMedicineForm((current) => ({ ...current, name: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label={PH_TEXT.categoryLabel}>
                        <input value={medicineForm.category} onChange={(event) => setMedicineForm((current) => ({ ...current, category: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label={PH_TEXT.unit}>
                        <input value={medicineForm.unit} onChange={(event) => setMedicineForm((current) => ({ ...current, unit: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label={PH_TEXT.defaultPrice}>
                        <input type="number" value={medicineForm.defaultPrice} onChange={(event) => setMedicineForm((current) => ({ ...current, defaultPrice: event.target.value }))} className={inputClassName} />
                      </Field>
                      {!editingMedicineId ? (
                        <Field label={PH_TEXT.quantity}>
                          <input type="number" value={medicineForm.stockQuantity} onChange={(event) => setMedicineForm((current) => ({ ...current, stockQuantity: event.target.value }))} className={inputClassName} />
                        </Field>
                      ) : (
                        <InfoCard label={`${PH_TEXT.stock} ${PH_TEXT.quantity}`} value={medicineForm.stockQuantity || "0"} />
                      )}
                      <Field label={PH_TEXT.alertLimit}>
                        <input type="number" value={medicineForm.minStockAlert} onChange={(event) => setMedicineForm((current) => ({ ...current, minStockAlert: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label={PH_TEXT.expiryDate}>
                        <input type="date" value={medicineForm.expiryDate} onChange={(event) => setMedicineForm((current) => ({ ...current, expiryDate: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label={PH_TEXT.supplier}>
                        <input value={medicineForm.supplier} onChange={(event) => setMedicineForm((current) => ({ ...current, supplier: event.target.value }))} className={inputClassName} />
                      </Field>
                    </div>

                    <Field label={PH_TEXT.notes}>
                      <textarea rows={3} value={medicineForm.notes} onChange={(event) => setMedicineForm((current) => ({ ...current, notes: event.target.value }))} className={inputClassName} />
                    </Field>

                    {editingMedicineId ? (
                      <label className="flex items-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-4 py-3 text-sm font-bold">
                        <input
                          type="checkbox"
                          checked={medicineForm.active}
                          onChange={(event) => setMedicineForm((current) => ({ ...current, active: event.target.checked }))}
                        />
                        {PH_TEXT.active}
                      </label>
                    ) : null}

                    <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                      {editingMedicineId ? (
                        <button
                          type="button"
                          onClick={resetMedicineForm}
                          className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] px-5 py-3 text-sm font-bold"
                        >
                          {PH_TEXT.cancelEdit}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={saving || !canCreate}
                        onClick={() => void handleSaveMedicine()}
                        className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60"
                      >
                        {saving ? PH_TEXT.saving : editingMedicineId ? PH_TEXT.saveChanges : PH_TEXT.addMedicine}
                      </button>
                    </div>
                  </div>
                ) : null}

                {activePanel === "stock" ? (
                  <div className="mt-5 space-y-5">
                    <div>
                      <h2 className="text-2xl font-black">{PH_TEXT.stockTitle}</h2>
                      <p className="mt-2 text-sm text-[var(--muted)]">{PH_TEXT.stockDesc}</p>
                    </div>

                    <Field label={PH_TEXT.medicineName}>
                      <select
                        value={stockForm.medicineId}
                        onChange={(event) => setStockForm((current) => ({ ...current, medicineId: event.target.value }))}
                        className={inputClassName}
                      >
                        <option value="">{PH_TEXT.selectMedicine}</option>
                        {medicines.map((medicine) => (
                          <option key={medicine.id} value={medicine.id}>
                            {medicine.name} - {PH_TEXT.stock} {medicine.stockQuantity}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <div className="grid gap-4 md:grid-cols-2">
                      <Field label={PH_TEXT.movementType}>
                        <select
                          value={stockForm.type}
                          onChange={(event) =>
                            setStockForm((current) => ({
                              ...current,
                              type: event.target.value as StockFormState["type"],
                            }))
                          }
                          className={inputClassName}
                        >
                          <option value="IN">{PH_TEXT.addStock}</option>
                          <option value="ADJUSTMENT">{PH_TEXT.manualAdjustment}</option>
                        </select>
                      </Field>
                      <Field label={stockForm.type === "ADJUSTMENT" ? PH_TEXT.adjustmentQuantity : PH_TEXT.quantity}>
                        <input
                          type="number"
                          value={stockForm.quantity}
                          onChange={(event) => setStockForm((current) => ({ ...current, quantity: event.target.value }))}
                          className={inputClassName}
                        />
                      </Field>
                    </div>

                    <Field label={PH_TEXT.reason}>
                      <textarea
                        rows={3}
                        value={stockForm.reason}
                        onChange={(event) => setStockForm((current) => ({ ...current, reason: event.target.value }))}
                        className={inputClassName}
                      />
                    </Field>

                    <button
                      type="button"
                      disabled={saving || !canEdit}
                      onClick={() => void handleStockAdjustment()}
                      className="w-full rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60"
                    >
                      {saving ? PH_TEXT.saving : PH_TEXT.saveMovement}
                    </button>
                  </div>
                ) : null}

                {activePanel === "registered" ? (
                  <div className="mt-5 space-y-5">
                    <div>
                      <h2 className="text-2xl font-black">{PH_TEXT.registeredTitle}</h2>
                      <p className="mt-2 text-sm text-[var(--muted)]">{PH_TEXT.registeredDesc}</p>
                    </div>

                    <SmartSelectWithCreate
                      label={PH_TEXT.patientSearch}
                      value={registeredForm.patientId}
                      options={patientOptions}
                      onSelect={(value) =>
                        setRegisteredForm({
                          patientId: value,
                          caseId: "",
                        })
                      }
                    />

                    {selectedPatient ? (
                      selectedPatient.cases && selectedPatient.cases.length > 0 ? (
                        <Field label={PH_TEXT.caseLabel}>
                          <select
                            value={registeredForm.caseId}
                            onChange={(event) =>
                              setRegisteredForm((current) => ({
                                ...current,
                                caseId: event.target.value,
                              }))
                            }
                            className={inputClassName}
                          >
                            <option value="">{PH_TEXT.caseRequiredBody.replace("اختر ", "").replace(".", "")}</option>
                            {selectedPatient.cases.map((item) => (
                              <option key={item.id} value={item.id}>
                                {(item.disease?.name || item.caseType || "حالة علاجية")} - {item.status}
                              </option>
                            ))}
                          </select>
                        </Field>
                      ) : (
                        <div className="rounded-2xl border border-amber-400/20 bg-amber-400/10 p-4 text-sm text-amber-100">
                          <p>{PH_TEXT.noCasesBody}</p>
                          <Link
                            href={`/patients/${selectedPatient.id}`}
                            className="mt-3 inline-flex rounded-xl border border-amber-300/30 px-4 py-2 font-bold"
                          >
                            {PH_TEXT.openPatientFile}
                          </Link>
                        </div>
                      )
                    ) : null}

                    {selectedCase ? (
                      <CaseBudgetPanel
                        approvedAmount={Number(selectedCase.approvedAmount || 0)}
                        spentAmount={Number(selectedCase.spentAmount || 0)}
                        remainingAmount={Number(selectedCase.remainingAmount || 0)}
                        draftTotal={draftTotal}
                        exceeded={budgetExceeded}
                      />
                    ) : null}

                    <SmartSelectWithCreate
                      label={PH_TEXT.addMedicineToPrescription}
                      value=""
                      options={medicineOptions}
                      canCreate={canCreate}
                      createLabel={PH_TEXT.createMedicineQuick}
                      createFields={[
                        { id: "name", label: PH_TEXT.medicineName, required: true },
                        { id: "category", label: PH_TEXT.categoryLabel },
                        { id: "unit", label: PH_TEXT.unit },
                        { id: "defaultPrice", label: PH_TEXT.defaultPrice, type: "number" },
                        { id: "stockQuantity", label: PH_TEXT.quantity, type: "number" },
                        { id: "minStockAlert", label: PH_TEXT.alertLimit, type: "number" },
                        { id: "expiryDate", label: PH_TEXT.expiryDate },
                        { id: "supplier", label: PH_TEXT.supplier },
                        { id: "notes", label: PH_TEXT.notes, type: "textarea" },
                      ]}
                      onSelect={(_, option) => addMedicineDraft(setSelectedRegisteredMedicines, option)}
                      onCreate={createMedicineOption}
                    />

                    <MedicineDraftList
                      drafts={selectedRegisteredMedicines}
                      medicines={medicines}
                      onUpdate={(medicineId, field, value) =>
                        updateMedicineDraft(setSelectedRegisteredMedicines, medicineId, field, value)
                      }
                      onRemove={(medicineId) => removeMedicineDraft(setSelectedRegisteredMedicines, medicineId)}
                    />

                    <button
                      type="button"
                      disabled={saving || !canDispense || budgetExceeded}
                      onClick={() => void handleRegisteredDispense()}
                      className="w-full rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60"
                    >
                      {saving ? PH_TEXT.saving : budgetExceeded ? PH_TEXT.budgetExceeded : PH_TEXT.saveDispense}
                    </button>
                  </div>
                ) : null}

                {activePanel === "direct" ? (
                  <div className="mt-5 space-y-5">
                    <div>
                      <h2 className="text-2xl font-black">{PH_TEXT.directTitle}</h2>
                      <p className="mt-2 text-sm text-[var(--muted)]">{PH_TEXT.directDesc}</p>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <Field label={PH_TEXT.patientNameLabel}>
                        <input value={directForm.patientName} onChange={(event) => setDirectForm((current) => ({ ...current, patientName: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label={PH_TEXT.patientPhoneLabel}>
                        <input value={directForm.patientPhone} onChange={(event) => setDirectForm((current) => ({ ...current, patientPhone: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label={PH_TEXT.ageLabel}>
                        <input value={directForm.age} onChange={(event) => setDirectForm((current) => ({ ...current, age: event.target.value }))} className={inputClassName} />
                      </Field>
                      <Field label={PH_TEXT.diagnosisLabel}>
                        <input value={directForm.diagnosis} onChange={(event) => setDirectForm((current) => ({ ...current, diagnosis: event.target.value }))} className={inputClassName} />
                      </Field>
                    </div>

                    <Field label={PH_TEXT.notes}>
                      <textarea rows={3} value={directForm.notes} onChange={(event) => setDirectForm((current) => ({ ...current, notes: event.target.value }))} className={inputClassName} />
                    </Field>

                    <SmartSelectWithCreate
                      label={PH_TEXT.addMedicineToDirect}
                      value=""
                      options={medicineOptions}
                      canCreate={canCreate}
                      createLabel={PH_TEXT.createMedicineQuick}
                      createFields={[
                        { id: "name", label: PH_TEXT.medicineName, required: true },
                        { id: "category", label: PH_TEXT.categoryLabel },
                        { id: "unit", label: PH_TEXT.unit },
                        { id: "defaultPrice", label: PH_TEXT.defaultPrice, type: "number" },
                        { id: "stockQuantity", label: PH_TEXT.quantity, type: "number" },
                        { id: "minStockAlert", label: PH_TEXT.alertLimit, type: "number" },
                        { id: "supplier", label: PH_TEXT.supplier },
                        { id: "notes", label: PH_TEXT.notes, type: "textarea" },
                      ]}
                      onSelect={(_, option) => addMedicineDraft(setSelectedDirectMedicines, option)}
                      onCreate={createMedicineOption}
                    />

                    <MedicineDraftList
                      drafts={selectedDirectMedicines}
                      medicines={medicines}
                      compact
                      onUpdate={(medicineId, field, value) =>
                        updateMedicineDraft(setSelectedDirectMedicines, medicineId, field, value)
                      }
                      onRemove={(medicineId) => removeMedicineDraft(setSelectedDirectMedicines, medicineId)}
                    />

                    <button
                      type="button"
                      disabled={saving || !canDispense}
                      onClick={() => void handleDirectDispense()}
                      className="w-full rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-60"
                    >
                      {saving ? PH_TEXT.saving : PH_TEXT.saveDirectDispense}
                    </button>
                  </div>
                ) : null}
              </div>
            </section>

            <section className="grid gap-6 xl:grid-cols-3">
              <RecordsPanel
                title={PH_TEXT.latestPrescriptions}
                description={PH_TEXT.latestPrescriptionsDesc}
                emptyTitle={PH_TEXT.noLatestPrescriptions}
                emptyDescription={PH_TEXT.noLatestPrescriptionsDesc}
              >
                {todayPrescriptions.map((prescription) => (
                  <MobileListCard key={prescription.id}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-black">
                          {prescription.patient?.fullName || `مريض #${prescription.patientId}`}
                        </h3>
                        <p className="mt-1 text-sm text-[var(--muted)]">
                          {prescription.diagnosis || PH_TEXT.noDiagnosis}
                        </p>
                      </div>
                      <Link href={`/patients/${prescription.patientId}`} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-sm font-bold">
                        {PH_TEXT.openFile}
                      </Link>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(prescription.items ?? []).map((item) => (
                        <span key={item.id} className="rounded-full border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-1 text-xs font-bold">
                          {item.medicineName} — {item.quantity}
                        </span>
                      ))}
                    </div>
                  </MobileListCard>
                ))}
              </RecordsPanel>

              <RecordsPanel
                title={PH_TEXT.latestDirectDispense}
                description={PH_TEXT.latestDirectDispenseDesc}
                emptyTitle={PH_TEXT.noLatestDirectDispense}
                emptyDescription={PH_TEXT.noLatestDirectDispenseDesc}
              >
                {todayDirectDispenses.map((item) => (
                  <MobileListCard key={item.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-black">{item.patientName}</h3>
                        <p className="mt-1 text-sm text-[var(--muted)]">
                          {item.diagnosis || PH_TEXT.noDiagnosis}
                        </p>
                      </div>
                      <div className="text-sm font-black text-[var(--accent-strong)]">
                        {formatCurrency(item.total)}
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-[var(--muted)]">
                      {item.medicineName} — {item.quantity}
                    </p>
                  </MobileListCard>
                ))}
              </RecordsPanel>

              <RecordsPanel
                title={PH_TEXT.latestMovements}
                description={PH_TEXT.latestMovementsDesc}
                emptyTitle={PH_TEXT.noLatestMovements}
                emptyDescription={PH_TEXT.noLatestMovementsDesc}
              >
                {movements.length > 0 ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] px-4 py-3 text-sm text-[var(--muted)]">
                  <span>
                    {PH_TEXT.showResults} <span className="font-black text-[var(--text)]">{movements.length}</span> {PH_TEXT.totalLabel}{" "}
                    <span className="font-black text-[var(--text)]">{movementsMeta.total}</span>
                  </span>
                  <span>
                    {PH_TEXT.pageLabel} <span className="font-black text-[var(--text)]">{movementsMeta.page}</span> /{" "}
                    <span className="font-black text-[var(--text)]">{movementsMeta.totalPages}</span>
                  </span>
                </div>
                {movements.map((movement) => (
                  <MobileListCard key={movement.id}>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-black">
                        {movement.medicine?.name || `دواء #${movement.medicineId}`}
                      </h3>
                      <Badge
                        tone={
                          movement.type === "OUT"
                            ? "danger"
                            : movement.type === "IN"
                              ? "success"
                              : "warning"
                        }
                      >
                        {movement.type}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm text-[var(--muted)]">{PH_TEXT.quantity}: {movement.quantity}</p>
                    <p className="mt-1 text-sm text-[var(--muted)]">{movement.reason || `بدون ${PH_TEXT.reason}`}</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">{formatDate(movement.createdAt)}</p>
                  </MobileListCard>
                ))}
                <PaginationControls
                  page={movementsMeta.page}
                  totalPages={movementsMeta.totalPages}
                  totalItems={movementsMeta.total}
                  rangeStart={movementsMeta.total === 0 ? 0 : (movementsMeta.page - 1) * movementsMeta.take + 1}
                  rangeEnd={Math.min(movementsMeta.page * movementsMeta.take, movementsMeta.total)}
                  onPageChange={setMovementPage}
                  onNext={() => setMovementPage((current) => Math.min(current + 1, movementsMeta.totalPages))}
                  onPrevious={() => setMovementPage((current) => Math.max(current - 1, 1))}
                />
                  </>
                ) : null}
              </RecordsPanel>
            </section>
          </>
        )}
      </div>
    </ProtectedPage>
  );
}

function MedicineCard({
  medicine,
  canEdit,
  saving,
  onEdit,
  onStock,
  onToggle,
}: {
  medicine: MedicineRecord;
  canEdit: boolean;
  saving: boolean;
  onEdit: () => void;
  onStock: () => void;
  onToggle: () => void;
}) {
  return (
    <MobileListCard
      title={medicine.name}
      subtitle={[medicine.category || "", medicine.unit || ""].filter(Boolean).join(" • ") || PH_TEXT.medicineAdmin}
      meta={`${PH_TEXT.stock} ${medicine.stockQuantity} • ${PH_TEXT.price} ${formatCurrency(medicine.defaultPrice)}`}
      statusBadge={
        <div className="flex flex-wrap gap-1">
          <Badge tone={medicine.active ? "success" : "neutral"}>
            {medicine.active ? PH_TEXT.active : PH_TEXT.inactive}
          </Badge>
          {isExpired(medicine.expiryDate) ? <Badge tone="danger">{PH_TEXT.expired}</Badge> : null}
          {!isExpired(medicine.expiryDate) && isExpiringSoon(medicine.expiryDate) ? (
            <Badge tone="warning">{PH_TEXT.nearExpiry}</Badge>
          ) : null}
        </div>
      }
      primaryAction={
        canEdit ? (
          <button type="button" onClick={onEdit} className="rounded-xl bg-[var(--accent)] px-2.5 py-1.5 text-[10px] font-black text-slate-950">
            {PH_TEXT.edit}
          </button>
        ) : undefined
      }
      details={
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <InfoCard label={PH_TEXT.stock} value={String(medicine.stockQuantity)} />
            <InfoCard label={PH_TEXT.alertLimit} value={String(medicine.minStockAlert)} />
            <InfoCard label={PH_TEXT.price} value={formatCurrency(medicine.defaultPrice)} />
            <InfoCard label={PH_TEXT.expiryDate} value={medicine.expiryDate ? formatDate(medicine.expiryDate) : "-"} />
          </div>

          {medicine.supplier || medicine.notes ? (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] p-3 text-xs text-[var(--muted)]">
              {medicine.supplier ? <p>{PH_TEXT.supplier}: {medicine.supplier}</p> : null}
              {medicine.notes ? <p className="mt-1">{medicine.notes}</p> : null}
            </div>
          ) : null}

          {canEdit ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onStock} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-sm font-bold">
                {PH_TEXT.editStock}
              </button>
              <button type="button" disabled={saving} onClick={onToggle} className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-3 py-2 text-sm font-bold disabled:opacity-60">
                {medicine.active ? PH_TEXT.inactive : PH_TEXT.active}
              </button>
            </div>
          ) : null}
        </>
      }
    />
  );
}

function RecordsPanel({
  title,
  description,
  emptyTitle,
  emptyDescription,
  children,
}: {
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  children: ReactNode;
}) {
  const items = (Array.isArray(children) ? children : [children]).filter(
    (item) => item !== null && item !== false && item !== undefined,
  );
  return (
    <div className="glass-panel p-4 sm:p-5 lg:p-6">
      <h2 className="text-lg font-black sm:text-2xl">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{description}</p>
      {items.length === 0 ? (
        <div className="mt-5">
          <EmptyState title={emptyTitle} description={emptyDescription} />
        </div>
      ) : (
        <div className="mt-5 space-y-3">{items}</div>
      )}
    </div>
  );
}

function MedicineDraftList({
  drafts,
  medicines,
  onUpdate,
  onRemove,
  compact = false,
}: {
  drafts: Record<number, SelectedMedicineDraft>;
  medicines: MedicineRecord[];
  onUpdate: (medicineId: number, field: keyof SelectedMedicineDraft, value: string) => void;
  onRemove: (medicineId: number) => void;
  compact?: boolean;
}) {
  const items = Object.values(drafts);

  if (items.length === 0) {
    return (
      <EmptyState
        title={PH_TEXT.medicinesRequiredTitle}
        description="اختر دواء من القائمة أو أضف عنصرًا جديدًا قبل الحفظ."
      />
    );
  }

  return (
    <div className="space-y-3">
      {items.map((row) => {
        const medicine = medicines.find((item) => item.id === row.medicineId);
        const total = Number(row.quantity || 0) * Number(row.unitPrice || 0);
        const available = Number(medicine?.stockQuantity ?? 0);
        const requested = Number(row.quantity || 0);
        const exceedsStock = requested > available;

        return (
          <div key={row.medicineId} className="rounded-[1.4rem] border border-[var(--border-color)] bg-[var(--surface-2)] p-4">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-black">{medicine?.name || `دواء #${row.medicineId}`}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {medicine?.unit || PH_TEXT.unit} - {PH_TEXT.stock} {available}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRemove(row.medicineId)}
                className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-sm font-bold text-rose-200"
              >
                {PH_TEXT.remove}
              </button>
            </div>

            {exceedsStock ? (
              <div className="mb-4 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                {PH_TEXT.exceedsStock}
              </div>
            ) : null}

            <div className={`grid gap-3 ${compact ? "md:grid-cols-3 xl:grid-cols-4" : "md:grid-cols-2 xl:grid-cols-6"}`}>
              <Field label={PH_TEXT.quantity}>
                <input type="number" value={row.quantity} onChange={(event) => onUpdate(row.medicineId, "quantity", event.target.value)} className={inputClassName} />
              </Field>
              <Field label={PH_TEXT.price}>
                <input type="number" value={row.unitPrice} onChange={(event) => onUpdate(row.medicineId, "unitPrice", event.target.value)} className={inputClassName} />
              </Field>
              {!compact ? (
                <>
                  <Field label={PH_TEXT.dosage}>
                    <input value={row.dosage} onChange={(event) => onUpdate(row.medicineId, "dosage", event.target.value)} className={inputClassName} />
                  </Field>
                  <Field label={PH_TEXT.duration}>
                    <input value={row.duration} onChange={(event) => onUpdate(row.medicineId, "duration", event.target.value)} className={inputClassName} />
                  </Field>
                  <Field label={PH_TEXT.instructions}>
                    <input value={row.instructions} onChange={(event) => onUpdate(row.medicineId, "instructions", event.target.value)} className={inputClassName} />
                  </Field>
                </>
              ) : null}
              <InfoCard label={PH_TEXT.total} value={formatCurrency(total)} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AlertPanel({
  title,
  tone,
  items,
  emptyText,
}: {
  title: string;
  tone: "neutral" | "warning" | "danger";
  items: Array<{ key: number; title: string; text: string }>;
  emptyText: string;
}) {
  return (
    <div className="glass-panel p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-black">{title}</h2>
        <Badge tone={tone}>{items.length}</Badge>
      </div>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--muted)]">{emptyText}</p>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map((item) => (
            <div key={item.key} className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-2)] p-3">
              <p className="font-black">{item.title}</p>
              <p className="mt-1 text-sm text-[var(--muted)]">{item.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ActionButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: (e?: React.MouseEvent) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      className={`pointer-events-auto relative z-10 rounded-2xl px-4 py-3 text-sm font-black transition ${
        active
          ? "bg-[var(--accent)] text-slate-950"
          : "border border-[var(--border-color)] bg-[var(--surface-2)]"
      }`}
    >
      {children}
    </button>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: (e?: React.MouseEvent) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      className={`pointer-events-auto relative z-10 rounded-full px-4 py-2 text-sm font-bold transition ${
        active
          ? "bg-[var(--accent)] text-slate-950"
          : "border border-[var(--border-color)] bg-[var(--surface-2)]"
      }`}
    >
      {children}
    </button>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-[var(--text-soft)]">{label}</span>
      {children}
    </label>
  );
}

function MetricCard({
  title,
  value,
  tone = "neutral",
}: {
  title: string;
  value: string;
  tone?: "neutral" | "warning" | "danger";
}) {
  return (
    <div className="glass-panel p-4">
      <p className="text-[11px] text-[var(--muted)] compact-clamp-2">{title}</p>
      <h2
        className={`mt-2 text-lg font-black sm:text-2xl ${
          tone === "danger"
            ? "text-rose-300"
            : tone === "warning"
              ? "text-amber-300"
              : "text-[var(--text)]"
        }`}
      >
        {value}
      </h2>
    </div>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--surface-3)] p-3">
      <p className="text-[11px] text-[var(--muted)]">{label}</p>
      <p className="mt-1 compact-clamp-2 text-sm font-black">{value}</p>
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
      {message}
    </div>
  );
}

function Badge({
  children,
  tone,
}: {
  children: ReactNode;
  tone: "neutral" | "success" | "warning" | "danger";
}) {
  const className =
    tone === "danger"
      ? "border-rose-500/20 bg-rose-500/10 text-rose-200"
      : tone === "warning"
        ? "border-amber-400/20 bg-amber-400/10 text-amber-100"
        : tone === "success"
          ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-100"
          : "border-[var(--border-color)] bg-[var(--surface-3)]";

  return <span className={`rounded-full border px-3 py-1 text-xs font-bold ${className}`}>{children}</span>;
}

async function readResponseBody<T>(response: Response) {
  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (contentType.includes("application/json")) {
    return (await response.json()) as T & ResponseEnvelope;
  }

  const text = await response.text();
  return {
    message: text.trim() || `Request failed with status ${response.status}`,
  } as T & ResponseEnvelope;
}

async function fetchJson<T>(url: string) {
  const response = await fetch(url, {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      Accept: "application/json; charset=utf-8",
    },
  });

  const payload = await readResponseBody<T>(response);
  if (!response.ok) {
    throw new Error(payload.error || payload.message || PH_TEXT.requestError);
  }

  return payload;
}

async function postJson<T = { message?: string }>(url: string, body: Record<string, unknown>) {
  const response = await fetch(url, {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      Accept: "application/json; charset=utf-8",
    },
    body: JSON.stringify(body),
  });

  const payload = await readResponseBody<T>(response);
  if (!response.ok) {
    throw new Error(payload.error || payload.message || PH_TEXT.saveError);
  }

  return payload;
}

async function putJson<T = { message?: string }>(url: string, body: Record<string, unknown>) {
  const response = await fetch(url, {
    method: "PUT",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      Accept: "application/json; charset=utf-8",
    },
    body: JSON.stringify(body),
  });

  const payload = await readResponseBody<T>(response);
  if (!response.ok) {
    throw new Error(payload.error || payload.message || PH_TEXT.updateError);
  }

  return payload;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("ar-YE", {
    style: "currency",
    currency: "YER",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("ar-YE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function isExpiringSoon(value?: string | null) {
  if (!value) {
    return false;
  }

  const expiryDate = new Date(value);
  const threshold = new Date();
  threshold.setDate(threshold.getDate() + 30);
  return expiryDate.getTime() <= threshold.getTime();
}

function isExpired(value?: string | null) {
  if (!value) {
    return false;
  }

  return new Date(value).getTime() < new Date().setHours(0, 0, 0, 0);
}

// أ¢â€‌â‚¬أ¢â€‌â‚¬ CaseBudgetPanel أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬أ¢â€‌â‚¬
// Displays the treatment approval budget for the selected patient case.
// Pure display أ¢â‚¬â€‌ no API calls, no schema changes, no financial logic touched.
function CaseBudgetPanel({
  approvedAmount,
  spentAmount,
  remainingAmount,
  draftTotal,
  exceeded,
}: {
  approvedAmount: number;
  spentAmount: number;
  remainingAmount: number;
  draftTotal: number;
  exceeded: boolean;
}) {
  const fmt = (v: number) =>
    new Intl.NumberFormat("ar-YE", {
      style: "currency",
      currency: "YER",
      maximumFractionDigits: 0,
    }).format(Number(v || 0));

  const spendRatio =
    approvedAmount > 0
      ? Math.min(100, Math.round((spentAmount / approvedAmount) * 100))
      : 0;

  const afterDraft = remainingAmount - draftTotal;

  return (
    <div
      className={`rounded-2xl border p-4 space-y-3 text-sm ${
        exceeded
          ? "border-red-500/40 bg-red-500/10"
          : remainingAmount === 0
            ? "border-amber-400/30 bg-amber-400/10"
            : "border-[var(--border-color)] bg-[var(--surface-2)]"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-black text-[var(--text)]">{PH_TEXT.selectedCaseBudget}</p>
        <span
          className={`rounded-full px-3 py-1 text-xs font-black ${
            exceeded
              ? "bg-red-500/20 text-red-300"
              : remainingAmount <= 0
                ? "bg-amber-400/20 text-amber-300"
              : "bg-emerald-500/20 text-emerald-300"
          }`}
        >
          {exceeded ? PH_TEXT.budgetExceededShort : remainingAmount <= 0 ? PH_TEXT.exhausted : PH_TEXT.withinLimit}
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
        <div
          className={`h-full rounded-full transition-all ${exceeded ? "bg-red-500" : "bg-[var(--accent)]"}`}
          style={{ width: `${spendRatio}%` }}
        />
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-2 py-2">
          <p className="text-[10px] text-[var(--muted)]">{PH_TEXT.approvedAmountLabel}</p>
          <p className="mt-1 font-black text-[var(--text)]">{fmt(approvedAmount)}</p>
        </div>
        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-3)] px-2 py-2">
          <p className="text-[10px] text-[var(--muted)]">{PH_TEXT.spentAmountLabel}</p>
          <p className="mt-1 font-black text-amber-300">{fmt(spentAmount)}</p>
        </div>
        <div
          className={`rounded-xl border px-2 py-2 ${
            remainingAmount <= 0
              ? "border-red-500/30 bg-red-500/10"
              : "border-emerald-500/30 bg-emerald-500/10"
          }`}
        >
          <p className="text-[10px] text-[var(--muted)]">{PH_TEXT.remainingAmountLabel}</p>
          <p
            className={`mt-1 font-black ${
              remainingAmount <= 0 ? "text-red-300" : "text-emerald-300"
            }`}
          >
            {fmt(remainingAmount)}
          </p>
        </div>
      </div>

      {/* Draft total row */}
      {draftTotal > 0 ? (
        <div
          className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
            exceeded
              ? "border-red-500/40 bg-red-500/10 text-red-300"
              : "border-[var(--border-color)] bg-[var(--surface-3)] text-[var(--muted)]"
          }`}
        >
          <span>{PH_TEXT.draftPrescriptionTotal}</span>
          <span className="font-black">{fmt(draftTotal)}</span>
        </div>
      ) : null}

      {exceeded ? (
        <p className="text-xs font-bold text-red-300">
          {PH_TEXT.budgetExceededDetail} ({fmt(draftTotal)} / {fmt(remainingAmount)})
        </p>
      ) : draftTotal > 0 && afterDraft >= 0 ? (
        <p className="text-xs text-[var(--muted)]">
          {PH_TEXT.remainingAfterDraft}: <span className="font-black text-emerald-300">{fmt(afterDraft)}</span>
        </p>
      ) : null}
    </div>
  );
}


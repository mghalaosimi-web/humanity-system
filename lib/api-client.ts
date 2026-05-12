"use client";

import type { AttachmentRecord } from "@/types/attachment";
import type { AuditLogEntry } from "@/types/audit";
import type { AuthSession, AppUser } from "@/types/auth";
import type {
  CaseApprovalRecord,
  CaseDeathSettlementRecord,
  CaseExpenseRecord,
  CaseRecord,
  DailyCaseReportRecord,
  DeathExpenseRecord,
} from "@/types/case";
import type { EmployeeAllowanceRecord } from "@/types/employee-allowance";
import type {
  AccountingCategoryRecord,
  FoodBasketBeneficiaryRecord,
  FoodBasketDistributionRecord,
  FoodBasketRecord,
} from "@/types/food-basket";
import type { HospitalServiceRecord } from "@/types/hospital-service";
import type { TreatmentRecord } from "@/types/pharmacy";
import type { PrisonerRecord } from "@/types/prisoner";
import type { PatientRecord } from "@/types/patient";
import type { MedicalSupplyRecord } from "@/types/supply";
import type { SystemSettings } from "@/hooks/use-system-settings";

async function safeJson<T>(response: Response): Promise<T | null> {
  const text = await response.text();

  if (!text.trim()) {
    return null;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const payload = await safeJson<T & { error?: string; message?: string }>(response);

  if (payload && typeof payload.error === "string" && typeof payload.message !== "string") {
    payload.message = payload.error;
  }

  if (!response.ok) {
    throw new ApiError(payload?.message ?? "حدث خطأ غير متوقع.", response.status);
  }

  if (payload === null) {
    throw new Error("استجابة الخادم فارغة.");
  }

  return payload as T;
}

async function requestJson<T>(input: string, init?: RequestInit) {
  const response = await fetch(input, {
    ...init,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      Accept: "application/json; charset=utf-8",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  return parseJsonResponse<T>(response);
}

export async function loginWithCredentials(username: string, password: string) {
  return requestJson<AuthSession>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function logoutSession() {
  return requestJson<{ ok: boolean }>("/api/logout", {
    method: "POST",
  });
}

export async function fetchCurrentSession(init?: RequestInit) {
  return requestJson<AuthSession>("/api/me", {
    method: "GET",
    ...init,
  });
}

export async function sendVerificationCode(userId: number) {
  return requestJson<{ ok: boolean; devCode?: string }>("/api/auth/send-code", {
    method: "POST",
    body: JSON.stringify({ userId }),
  });
}

export async function verifyVerificationCode(userId: number, code: string) {
  return requestJson<AuthSession>("/api/auth/verify-code", {
    method: "POST",
    body: JSON.stringify({ userId, code }),
  });
}

export async function fetchUsers() {
  const payload = await requestJson<{ data?: AppUser[] } | AppUser[]>("/api/users", { method: "GET" });
  if (Array.isArray(payload)) {
    return payload;
  }
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function createUser(user: Record<string, unknown>) {
  const payload = await requestJson<{ data?: AppUser; meta?: Record<string, unknown> } | AppUser>("/api/users", {
    method: "POST",
    body: JSON.stringify(user),
  });
  if ("data" in payload && payload.data) {
    return Object.assign({}, payload.data, {
      data: payload.data,
      meta: payload.meta,
    });
  }
  return Object.assign({}, payload as AppUser, {
    data: payload as AppUser,
  });
}

export async function updateUser(id: number, user: Record<string, unknown>) {
  const payload = await requestJson<{ data?: AppUser } | AppUser>(`/api/users/${id}`, {
    method: "PUT",
    body: JSON.stringify(user),
  });
  if ("data" in payload && payload.data) {
    return payload.data;
  }
  return payload as AppUser;
}

export async function fetchUserDetails<T>(id: number) {
  const payload = await requestJson<{ data?: T } | T>(`/api/users/${id}`, { method: "GET" });
  if (payload && typeof payload === "object" && "data" in payload && payload.data) {
    return payload.data;
  }
  return payload as T;
}

export async function fetchAuditLogEntries<T>(query?: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && String(value).trim()) {
        params.set(key, String(value));
      }
    }
  }

  return requestJson<T>(`/api/audit-log${params.toString() ? `?${params.toString()}` : ""}`, {
    method: "GET",
  });
}

export async function fetchRoles<T>() {
  const payload = await requestJson<{ data?: T } | T>("/api/roles", { method: "GET" });
  if (payload && typeof payload === "object" && "data" in payload && payload.data) {
    return payload.data;
  }
  return payload as T;
}

export async function createRole<T>(payload: Record<string, unknown>) {
  const response = await requestJson<{ data?: T } | T>("/api/roles", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (response && typeof response === "object" && "data" in response && response.data) {
    return response.data;
  }
  return response as T;
}

export async function updateRole<T>(id: string, payload: Record<string, unknown>) {
  const response = await requestJson<{ data?: T } | T>(`/api/roles/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  if (response && typeof response === "object" && "data" in response && response.data) {
    return response.data;
  }
  return response as T;
}

export async function duplicateRole<T>(id: string, payload: Record<string, unknown>) {
  const response = await requestJson<{ data?: T } | T>(`/api/roles/${id}/duplicate`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (response && typeof response === "object" && "data" in response && response.data) {
    return response.data;
  }
  return response as T;
}

export async function disableRole<T>(id: string) {
  const response = await requestJson<{ data?: T } | T>(`/api/roles/${id}`, {
    method: "DELETE",
  });
  if (response && typeof response === "object" && "data" in response && response.data) {
    return response.data;
  }
  return response as T;
}

export async function fetchPermissionCatalog<T>() {
  const payload = await requestJson<{ data?: T } | T>("/api/permissions/catalog", { method: "GET" });
  if (payload && typeof payload === "object" && "data" in payload && payload.data) {
    return payload.data;
  }
  return payload as T;
}

export async function fetchPermissionTemplates<T>() {
  const payload = await requestJson<{ data?: T } | T>("/api/permissions/templates", { method: "GET" });
  if (payload && typeof payload === "object" && "data" in payload && payload.data) {
    return payload.data;
  }
  return payload as T;
}

export async function patchUserPermissions<T>(id: number, payload: Record<string, unknown>) {
  const response = await requestJson<{ data?: T } | T>(`/api/users/${id}/permissions`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  if (response && typeof response === "object" && "data" in response && response.data) {
    return response.data;
  }
  return response as T;
}

export async function patchUserStatus<T>(id: number, payload: Record<string, unknown>) {
  const response = await requestJson<{ data?: T } | T>(`/api/users/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  if (response && typeof response === "object" && "data" in response && response.data) {
    return response.data;
  }
  return response as T;
}

export async function resetUserPassword<T>(id: number, payload: Record<string, unknown>) {
  const response = await requestJson<{ data?: T } | T>(`/api/users/${id}/reset-password`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (response && typeof response === "object" && "data" in response && response.data) {
    return response.data;
  }
  return response as T;
}

export async function createUserInviteLink<T>(id: number) {
  const response = await requestJson<{ data?: T } | T>(`/api/users/${id}/invite`, {
    method: "POST",
  });
  if (response && typeof response === "object" && "data" in response && response.data) {
    return response.data;
  }
  return response as T;
}

export async function fetchInviteByToken<T>(token: string) {
  const response = await requestJson<{ data?: T } | T>(`/api/auth/invite?token=${encodeURIComponent(token)}`, {
    method: "GET",
  });
  if (response && typeof response === "object" && "data" in response && response.data) {
    return response.data;
  }
  return response as T;
}

export async function acceptInvite<T>(payload: Record<string, unknown>) {
  return requestJson<T>("/api/auth/accept-invite", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function changePassword<T>(payload: Record<string, unknown>) {
  return requestJson<T>("/api/auth/change-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteUser(id: number) {
  return requestJson<{ ok: boolean }>(`/api/users/${id}`, {
    method: "DELETE",
  });
}

export async function fetchCases() {
  return requestJson<CaseRecord[]>("/api/cases", { method: "GET" });
}

export async function fetchCaseById(id: number) {
  return requestJson<CaseRecord>(`/api/cases/${id}`, { method: "GET" });
}

export async function createCase(caseItem: Omit<CaseRecord, "id">) {
  return requestJson<CaseRecord>("/api/cases", {
    method: "POST",
    body: JSON.stringify(caseItem),
  });
}

export async function updateCase(id: number, caseItem: Record<string, unknown>) {
  return requestJson<CaseRecord>(`/api/cases/${id}`, {
    method: "PUT",
    body: JSON.stringify(caseItem),
  });
}

export async function deleteCase(id: number) {
  return requestJson<{ ok: boolean }>(`/api/cases/${id}`, {
    method: "DELETE",
  });
}

export async function fetchCaseApprovals(caseId: number) {
  return requestJson<CaseApprovalRecord[]>(`/api/cases/${caseId}/approvals`, { method: "GET" });
}

export async function createCaseApproval(caseId: number, payload: Record<string, unknown>) {
  return requestJson<CaseApprovalRecord>(`/api/cases/${caseId}/approvals`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchCaseExpenses(caseId: number) {
  return requestJson<CaseExpenseRecord[]>(`/api/cases/${caseId}/expenses`, { method: "GET" });
}

export async function createCaseExpense(caseId: number, payload: Record<string, unknown>) {
  return requestJson<CaseExpenseRecord>(`/api/cases/${caseId}/expenses`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchDeathExpenses(caseId: number) {
  return requestJson<DeathExpenseRecord[]>(`/api/cases/${caseId}/death-expenses`, { method: "GET" });
}

export async function createDeathExpense(caseId: number, payload: Record<string, unknown>) {
  return requestJson<DeathExpenseRecord>(`/api/cases/${caseId}/death-expenses`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchDailyCaseReports(caseId: number) {
  return requestJson<DailyCaseReportRecord[]>(`/api/cases/${caseId}/daily-reports`, { method: "GET" });
}

export async function createDailyCaseReport(caseId: number, payload: Record<string, unknown>) {
  return requestJson<DailyCaseReportRecord>(`/api/cases/${caseId}/daily-reports`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchCaseSettlement(caseId: number) {
  return requestJson<CaseDeathSettlementRecord | null>(`/api/cases/${caseId}/settlement`, { method: "GET" });
}

export async function upsertCaseSettlement(caseId: number, payload: Record<string, unknown>) {
  return requestJson<CaseDeathSettlementRecord>(`/api/cases/${caseId}/settlement`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function fetchPrisoners() {
  const payload = await requestJson<{ data?: PrisonerRecord[] } | PrisonerRecord[]>("/api/prisoners", {
    method: "GET",
  });
  if (Array.isArray(payload)) {
    return payload;
  }
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function fetchPrisonersList(query?: Record<string, string | number | boolean | undefined>) {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && String(value).trim()) {
        params.set(key, String(value));
      }
    }
  }

  return requestJson<
    | {
        data?: PrisonerRecord[];
        meta?: {
          page?: number;
          limit?: number;
          total?: number;
          totalPages?: number;
          count?: number;
          stats?: {
            totalPrisoners?: number;
            referredToSanaaCount?: number;
            nearingEndCount?: number;
            endedCount?: number;
          };
        };
      }
    | PrisonerRecord[]
  >(
    `/api/prisoners${params.toString() ? `?${params.toString()}` : ""}`,
    { method: "GET" },
  );
}

export async function fetchPatientsList(query?: Record<string, string | number | boolean | undefined>) {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && String(value).trim()) {
        params.set(key, String(value));
      }
    }
  }

  return requestJson<
    | {
        data?: PatientRecord[];
        meta?: {
          page?: number;
          limit?: number;
          total?: number;
          totalPages?: number;
          count?: number;
        };
      }
    | PatientRecord[]
  >(
    `/api/patients${params.toString() ? `?${params.toString()}` : ""}`,
    { method: "GET" },
  );
}

export async function fetchPatients(search = "", take = 50, page = 1) {
  const payload = await fetchPatientsList({
    q: search.trim() || undefined,
    take: take > 0 ? take : undefined,
    page,
  });

  if (Array.isArray(payload)) {
    return payload;
  }

  return Array.isArray(payload.data) ? payload.data : [];
}

export async function fetchPatientById(id: number) {
  const payload = await requestJson<{ data?: PatientRecord } | PatientRecord>(
    `/api/patients/${id}`,
    { method: "GET" },
  );

  if ("data" in payload && payload.data) {
    return payload.data;
  }

  return payload as PatientRecord;
}

export async function createPatient(patient: Record<string, unknown>) {
  const payload = await requestJson<{ data?: PatientRecord } | PatientRecord>("/api/patients", {
    method: "POST",
    body: JSON.stringify(patient),
  });

  if ("data" in payload && payload.data) {
    return payload.data;
  }

  return payload as PatientRecord;
}

export async function createPrisoner(prisoner: Record<string, unknown>) {
  return requestJson<PrisonerRecord>("/api/prisoners", {
    method: "POST",
    body: JSON.stringify(prisoner),
  });
}

export async function updatePrisoner(id: number, prisoner: Record<string, unknown>) {
  return requestJson<PrisonerRecord>(`/api/prisoners/${id}`, {
    method: "PUT",
    body: JSON.stringify(prisoner),
  });
}

export async function deletePrisoner(id: number) {
  return requestJson<{ ok: boolean }>(`/api/prisoners/${id}`, {
    method: "DELETE",
  });
}

export async function fetchTreatments() {
  return requestJson<TreatmentRecord[]>("/api/pharmacy", { method: "GET" });
}

export async function createTreatment(treatment: Omit<TreatmentRecord, "id">) {
  return requestJson<TreatmentRecord>("/api/pharmacy", {
    method: "POST",
    body: JSON.stringify(treatment),
  });
}

export async function updateTreatment(id: number, treatment: Record<string, unknown>) {
  return requestJson<TreatmentRecord>(`/api/pharmacy/${id}`, {
    method: "PUT",
    body: JSON.stringify(treatment),
  });
}

export async function deleteTreatment(id: number) {
  return requestJson<{ ok: boolean }>(`/api/pharmacy/${id}`, {
    method: "DELETE",
  });
}

export async function fetchSupplies() {
  return requestJson<MedicalSupplyRecord[]>("/api/supplies", { method: "GET" });
}

export async function createSupply(supply: Omit<MedicalSupplyRecord, "id">) {
  return requestJson<MedicalSupplyRecord>("/api/supplies", {
    method: "POST",
    body: JSON.stringify(supply),
  });
}

export async function updateSupply(id: number, supply: Record<string, unknown>) {
  return requestJson<MedicalSupplyRecord>(`/api/supplies/${id}`, {
    method: "PUT",
    body: JSON.stringify(supply),
  });
}

export async function deleteSupply(id: number) {
  return requestJson<{ ok: boolean }>(`/api/supplies/${id}`, {
    method: "DELETE",
  });
}

export async function fetchHospitalServices() {
  return requestJson<HospitalServiceRecord[]>("/api/hospital-services", { method: "GET" });
}

export async function createHospitalService(payload: Record<string, unknown>) {
  return requestJson<HospitalServiceRecord>("/api/hospital-services", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateHospitalService(id: number, payload: Record<string, unknown>) {
  return requestJson<HospitalServiceRecord>(`/api/hospital-services/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteHospitalService(id: number) {
  return requestJson<{ ok: boolean }>(`/api/hospital-services/${id}`, {
    method: "DELETE",
  });
}

export async function fetchEmployeeAllowances(query?: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && String(value).trim()) {
        params.set(key, String(value));
      }
    }
  }

  const payload = await requestJson<{ data?: EmployeeAllowanceRecord[] } | EmployeeAllowanceRecord[]>(
    `/api/employee-allowances${params.toString() ? `?${params.toString()}` : ""}`,
    { method: "GET" },
  );

  if (Array.isArray(payload)) {
    return payload;
  }

  return Array.isArray(payload.data) ? payload.data : [];
}

export async function createEmployeeAllowance(payload: Record<string, unknown>) {
  const response = await requestJson<{ data?: EmployeeAllowanceRecord } | EmployeeAllowanceRecord>("/api/employee-allowances", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  if (response && typeof response === "object" && "data" in response && response.data) {
    return response.data;
  }

  return response as EmployeeAllowanceRecord;
}

export async function updateEmployeeAllowance(id: number, payload: Record<string, unknown>) {
  return requestJson<EmployeeAllowanceRecord>(`/api/employee-allowances/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteEmployeeAllowance(id: number) {
  return requestJson<{ ok: boolean }>(`/api/employee-allowances/${id}`, {
    method: "DELETE",
  });
}

export async function fetchEmployeeAllowanceSummary<T>(query?: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && String(value).trim()) {
        params.set(key, String(value));
      }
    }
  }

  const payload = await requestJson<{ data?: T } | T>(
    `/api/employee-allowances/summary${params.toString() ? `?${params.toString()}` : ""}`,
    { method: "GET" },
  );

  if (payload && typeof payload === "object" && "data" in payload && payload.data) {
    return payload.data;
  }

  return payload as T;
}

export async function fetchUserAllowances<T>(id: number, query?: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && String(value).trim()) {
        params.set(key, String(value));
      }
    }
  }

  const payload = await requestJson<{ data?: T } | T>(
    `/api/users/${id}/allowances${params.toString() ? `?${params.toString()}` : ""}`,
    { method: "GET" },
  );

  if (payload && typeof payload === "object" && "data" in payload && payload.data) {
    return payload.data;
  }

  return payload as T;
}

export async function fetchAccountingCategories() {
  return requestJson<AccountingCategoryRecord[]>("/api/accounting-categories", { method: "GET" });
}

export async function createAccountingCategory(payload: Record<string, unknown>) {
  return requestJson<AccountingCategoryRecord>("/api/accounting-categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchFoodBasketBeneficiaries() {
  return requestJson<FoodBasketBeneficiaryRecord[]>("/api/food-basket-beneficiaries", { method: "GET" });
}

export async function createFoodBasketBeneficiary(payload: Record<string, unknown>) {
  return requestJson<FoodBasketBeneficiaryRecord>("/api/food-basket-beneficiaries", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateFoodBasketBeneficiary(id: number, payload: Record<string, unknown>) {
  return requestJson<FoodBasketBeneficiaryRecord>(`/api/food-basket-beneficiaries/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteFoodBasketBeneficiary(id: number) {
  return requestJson<{ ok: boolean }>(`/api/food-basket-beneficiaries/${id}`, {
    method: "DELETE",
  });
}

export async function fetchFoodBaskets() {
  return requestJson<FoodBasketRecord[]>("/api/food-baskets", { method: "GET" });
}

export async function createFoodBasket(payload: Record<string, unknown>) {
  return requestJson<FoodBasketRecord>("/api/food-baskets", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateFoodBasket(id: number, payload: Record<string, unknown>) {
  return requestJson<FoodBasketRecord>(`/api/food-baskets/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteFoodBasket(id: number) {
  return requestJson<{ ok: boolean }>(`/api/food-baskets/${id}`, {
    method: "DELETE",
  });
}

export async function fetchFoodBasketDistributions() {
  return requestJson<FoodBasketDistributionRecord[]>("/api/food-basket-distributions", { method: "GET" });
}

export async function createFoodBasketDistribution(payload: Record<string, unknown>) {
  return requestJson<FoodBasketDistributionRecord>("/api/food-basket-distributions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateFoodBasketDistribution(id: number, payload: Record<string, unknown>) {
  return requestJson<FoodBasketDistributionRecord>(`/api/food-basket-distributions/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteFoodBasketDistribution(id: number) {
  return requestJson<{ ok: boolean }>(`/api/food-basket-distributions/${id}`, {
    method: "DELETE",
  });
}

export async function fetchAuditLogs() {
  return requestJson<AuditLogEntry[]>("/api/audit-logs", { method: "GET" });
}

export async function createAuditLogEntry(payload: Record<string, unknown>) {
  return requestJson<AuditLogEntry>("/api/audit-logs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchSystemSettings() {
  return requestJson<SystemSettings>("/api/system-settings", { method: "GET" });
}

export async function saveSystemSettings(payload: Record<string, unknown>) {
  return requestJson<SystemSettings>("/api/system-settings", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function enableEmergencyMode(code: string) {
  return requestJson<{ emergencyModeEnabled: boolean; emergencyModeExpiresAt: string | null }>(
    "/api/system-settings/emergency-mode",
    {
      method: "POST",
      body: JSON.stringify({ code }),
    },
  );
}

export async function disableEmergencyMode() {
  return requestJson<{ emergencyModeEnabled: boolean; emergencyModeExpiresAt: string | null }>(
    "/api/system-settings/emergency-mode",
    {
      method: "DELETE",
    },
  );
}

export async function fetchAttachments(entityType?: string, entityId?: number) {
  const search = new URLSearchParams();
  if (entityType) {
    search.set("entityType", entityType);
  }
  if (entityId !== undefined) {
    search.set("entityId", String(entityId));
  }

  const payload = await requestJson<{ data?: AttachmentRecord[] } | AttachmentRecord[]>(
    `/api/attachments${search.toString() ? `?${search.toString()}` : ""}`,
    { method: "GET" },
  );

  if (Array.isArray(payload)) {
    return payload;
  }

  return Array.isArray(payload.data) ? payload.data : [];
}

export async function createAttachment(attachment: Omit<AttachmentRecord, "id" | "createdAt">) {
  return requestJson<AttachmentRecord>("/api/attachments", {
    method: "POST",
    body: JSON.stringify(attachment),
  });
}

export async function deleteAttachment(id: number) {
  return requestJson<{ ok: boolean }>(`/api/attachments/${id}`, {
    method: "DELETE",
  });
}

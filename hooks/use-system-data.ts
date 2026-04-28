"use client";

import { useMemo } from "react";
import { useRemoteRecords } from "@/hooks/use-remote-records";
import {
  createCase,
  createEmployeeAllowance,
  createFoodBasket,
  createFoodBasketBeneficiary,
  createFoodBasketDistribution,
  createHospitalService,
  createPrisoner,
  createSupply,
  createTreatment,
  createUser,
  deleteCase,
  deleteEmployeeAllowance,
  deleteFoodBasket,
  deleteFoodBasketBeneficiary,
  deleteFoodBasketDistribution,
  deleteHospitalService,
  deletePrisoner,
  deleteSupply,
  deleteTreatment,
  deleteUser,
  fetchAccountingCategories,
  fetchCases,
  fetchEmployeeAllowances,
  fetchFoodBasketBeneficiaries,
  fetchFoodBasketDistributions,
  fetchFoodBaskets,
  fetchHospitalServices,
  fetchPrisoners,
  fetchSupplies,
  fetchTreatments,
  fetchUsers,
  updateCase,
  updateEmployeeAllowance,
  updateFoodBasket,
  updateFoodBasketBeneficiary,
  updateFoodBasketDistribution,
  updateHospitalService,
  updatePrisoner,
  updateSupply,
  updateTreatment,
  updateUser,
} from "@/lib/api-client";
import type { AppUser } from "@/types/auth";
import type { CaseRecord } from "@/types/case";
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
import type { MedicalSupplyRecord } from "@/types/supply";
import { useEffect, useState } from "react";

export function useCasesData() {
  const options = useMemo(
    () => ({
      fetchRecords: fetchCases,
      createRecord: createCase as (record: Omit<CaseRecord, "id">) => Promise<CaseRecord>,
      updateRecord: updateCase,
      deleteRecord: deleteCase,
    }),
    [],
  );

  return useRemoteRecords(options);
}

export function usePrisonersData() {
  const options = useMemo(
    () => ({
      fetchRecords: fetchPrisoners,
      createRecord: createPrisoner as (record: Omit<PrisonerRecord, "id">) => Promise<PrisonerRecord>,
      updateRecord: updatePrisoner,
      deleteRecord: deletePrisoner,
    }),
    [],
  );

  return useRemoteRecords(options);
}

export function usePharmacyData() {
  const options = useMemo(
    () => ({
      fetchRecords: fetchTreatments,
      createRecord: createTreatment as (record: Omit<TreatmentRecord, "id">) => Promise<TreatmentRecord>,
      updateRecord: updateTreatment,
      deleteRecord: deleteTreatment,
    }),
    [],
  );

  return useRemoteRecords(options);
}

export function useSuppliesData() {
  const options = useMemo(
    () => ({
      fetchRecords: fetchSupplies,
      createRecord: createSupply as (record: Omit<MedicalSupplyRecord, "id">) => Promise<MedicalSupplyRecord>,
      updateRecord: updateSupply,
      deleteRecord: deleteSupply,
    }),
    [],
  );

  return useRemoteRecords(options);
}

export function useHospitalServicesData() {
  const options = useMemo(
    () => ({
      fetchRecords: fetchHospitalServices,
      createRecord: createHospitalService as (
        record: Omit<HospitalServiceRecord, "id">
      ) => Promise<HospitalServiceRecord>,
      updateRecord: updateHospitalService,
      deleteRecord: deleteHospitalService,
    }),
    [],
  );

  return useRemoteRecords(options);
}

export function useEmployeeAllowancesData() {
  const options = useMemo(
    () => ({
      fetchRecords: fetchEmployeeAllowances,
      createRecord: createEmployeeAllowance as (
        record: Omit<EmployeeAllowanceRecord, "id">
      ) => Promise<EmployeeAllowanceRecord>,
      updateRecord: updateEmployeeAllowance,
      deleteRecord: deleteEmployeeAllowance,
    }),
    [],
  );

  return useRemoteRecords(options);
}

export function useFoodBasketBeneficiariesData() {
  const options = useMemo(
    () => ({
      fetchRecords: fetchFoodBasketBeneficiaries,
      createRecord: createFoodBasketBeneficiary as (
        record: Omit<FoodBasketBeneficiaryRecord, "id">
      ) => Promise<FoodBasketBeneficiaryRecord>,
      updateRecord: updateFoodBasketBeneficiary,
      deleteRecord: deleteFoodBasketBeneficiary,
    }),
    [],
  );

  return useRemoteRecords(options);
}

export function useFoodBasketsData() {
  const options = useMemo(
    () => ({
      fetchRecords: fetchFoodBaskets,
      createRecord: createFoodBasket as (
        record: Omit<FoodBasketRecord, "id">
      ) => Promise<FoodBasketRecord>,
      updateRecord: updateFoodBasket,
      deleteRecord: deleteFoodBasket,
    }),
    [],
  );

  return useRemoteRecords(options);
}

export function useFoodBasketDistributionsData() {
  const options = useMemo(
    () => ({
      fetchRecords: fetchFoodBasketDistributions,
      createRecord: createFoodBasketDistribution as (
        record: Omit<FoodBasketDistributionRecord, "id">
      ) => Promise<FoodBasketDistributionRecord>,
      updateRecord: updateFoodBasketDistribution,
      deleteRecord: deleteFoodBasketDistribution,
    }),
    [],
  );

  return useRemoteRecords(options);
}

export function useAccountingCategoriesData() {
  const [records, setRecords] = useState<AccountingCategoryRecord[]>([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const nextRecords = await fetchAccountingCategories();
        if (!active) {
          return;
        }
        setRecords(nextRecords);
      } catch (error) {
        console.error("Failed to fetch accounting categories:", error);
      } finally {
        if (active) {
          setIsReady(true);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, []);

  return {
    records,
    isReady,
    setRecords,
    refresh: async () => {
      const nextRecords = await fetchAccountingCategories();
      setRecords(nextRecords);
      setIsReady(true);
    },
  };
}

export function useUsersData() {
  const [records, setRecords] = useState<AppUser[]>([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const nextRecords = await fetchUsers();
        if (!active) {
          return;
        }
        setRecords(nextRecords);
      } catch (error) {
        console.error("Failed to fetch users:", error);
      } finally {
        if (active) {
          setIsReady(true);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, []);

  const createRecord = async (record: Record<string, unknown>) => {
    const createdRecord = await createUser(record);
    setRecords((current) => [createdRecord, ...current]);
    return createdRecord;
  };

  const updateRecord = async (id: number, record: Record<string, unknown>) => {
    const updatedRecord = await updateUser(id, record);
    setRecords((current) => current.map((item) => (item.id === id ? updatedRecord : item)));
    return updatedRecord;
  };

  const refresh = async () => {
    const nextRecords = await fetchUsers();
    setRecords(nextRecords);
    setIsReady(true);
  };

  return {
    records,
    isReady,
    setRecords,
    createRecord,
    updateRecord,
    deleteRecord: async (id: number) => {
      const result = await deleteUser(id);
      setRecords((current) => current.filter((item) => item.id !== id));
      return result;
    },
    refresh,
  };
}

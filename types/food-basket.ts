export interface AccountingCategoryRecord {
  id: number;
  name: string;
  description: string;
  isActive: boolean;
  createdAt: string;
}

export interface FoodBasketBeneficiaryRecord {
  id: number;
  name: string;
  phone: string;
  governorate: string;
  area: string;
  socialStatus: string;
  familySize: number;
  notes: string;
  profileImageUrl?: string | null;
  createdAt: string;
}

export interface FoodBasketRecord {
  id: number;
  name: string;
  contents: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  transportCost: number;
  storageCost: number;
  purchaseCost: number;
  supportCost: number;
  distributionCost: number;
  notes: string;
  status: string;
  accountingCategoryId?: number | null;
  accountingCategoryName?: string | null;
  preparedById?: number | null;
  preparedByName?: string | null;
  createdAt: string;
}

export interface FoodBasketDistributionRecord {
  id: number;
  beneficiaryId: number;
  beneficiaryName?: string | null;
  basketId: number;
  basketName?: string | null;
  responsibleEmployeeId?: number | null;
  responsibleEmployeeName?: string | null;
  quantity: number;
  totalCost: number;
  transportCost: number;
  storageCost: number;
  purchaseCost: number;
  supportCost: number;
  distributionDate: string;
  distributionStatus: string;
  notes: string;
  createdAt: string;
}

export interface FoodBasketBeneficiaryFormValues {
  name: string;
  phone: string;
  governorate: string;
  area: string;
  socialStatus: string;
  familySize: string;
  notes: string;
  profileImageUrl: string;
}

export interface FoodBasketFormValues {
  name: string;
  contents: string;
  quantity: string;
  unitPrice: string;
  totalPrice: string;
  transportCost: string;
  storageCost: string;
  purchaseCost: string;
  supportCost: string;
  distributionCost: string;
  notes: string;
  status: string;
  accountingCategoryId: string;
}

export interface FoodBasketDistributionFormValues {
  beneficiaryId: string;
  basketId: string;
  responsibleEmployeeId: string;
  quantity: string;
  totalCost: string;
  transportCost: string;
  storageCost: string;
  purchaseCost: string;
  supportCost: string;
  distributionDate: string;
  distributionStatus: string;
  notes: string;
}

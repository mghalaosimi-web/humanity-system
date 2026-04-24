export interface HospitalServiceRecord {
  id: number;
  name: string;
  department: string;
  basePrice: number;
  allowDiscount: boolean;
  discountPercent: number;
  discountedPrice: number;
  isActive: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface HospitalServiceFormValues {
  name: string;
  department: string;
  basePrice: string;
  allowDiscount: boolean;
  discountPercent: string;
  isActive: boolean;
}

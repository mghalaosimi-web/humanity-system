type DbUser = {
  id: number;
  employeeNumber: string;
  name: string;
  username: string;
  phone: string;
  email: string | null;
  role: string;
  jobTitle: string;
  branch: string;
  department: string;
  employmentStatus: string;
  accountStatus: string;
  phoneVerified: boolean;
  firstLoginCompleted: boolean;
  mustChangePassword: boolean;
  approvalNotes: string | null;
  notes: string | null;
  verificationCode: string | null;
  lastLoginAt: Date | null;
  profileImageUrl: string | null;
  createdAt: Date;
  permissions?: DbUserPermission[];
};

type DbUserPermission = {
  id: number;
  userId: number;
  module: string;
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
  createdAt: Date;
  updatedAt: Date;
};

type DbAuditLog = {
  id: number;
  action: string;
  module: string;
  entityType: string | null;
  entityId: string | null;
  entityName: string | null;
  actorId: number | null;
  actorName: string;
  actorRole: string | null;
  details: string;
  oldValues: string | null;
  newValues: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  isEmergency: boolean;
  createdAt: Date;
};

type DbSystemSettings = {
  id: number;
  systemName: string;
  managerName: string;
  mainHospital: string;
  defaultDiscountPercent: number;
  organizationName: string;
  defaultGovernorate: string;
  enabledModules: string;
  generalSettings: string;
  emergencyCodeHash: string | null;
  emergencyModeEnabled: boolean;
  emergencyModeExpiresAt: Date | null;
  emergencyActivatedById: number | null;
  createdAt: Date;
  updatedAt: Date;
};

type DbCase = {
  id: number;
  caseNumber: string;
  name: string;
  caseType: string;
  hospital: string;
  branch: string;
  diagnosis: string;
  approvedType: string;
  approvedAmount: number;
  usedAmount: number;
  notes: string;
  profileImageUrl: string | null;
  beneficiaryStatus: string;
  deathDate: Date | null;
  deathNotes: string | null;
  isPrisoner: boolean;
  prisonName: string | null;
  prisonCity: string | null;
  authority: string | null;
  createdAt: Date;
  approvals?: DbCaseApproval[];
  expenses?: DbCaseExpense[];
  deathExpenses?: DbDeathExpense[];
  dailyReports?: DbDailyCaseReport[];
  settlements?: DbCaseDeathSettlement[];
};

type DbPrisoner = {
  id: number;
  name: string;
  profileImageUrl: string | null;
  prisonerNumber: string;
  prisonName: string;
  prisonCity: string;
  authority: string;
  treatmentReason: string;
  hospital: string;
  diagnosis: string;
  referredToSanaa: boolean;
  approvedType: string;
  approvedAmount: number;
  usedAmount: number;
  notes: string;
  createdAt: Date;
};

type DbPharmacyRecord = {
  id: number;
  caseId: number | null;
  patient: string;
  disease: string;
  medicine: string;
  quantity: number;
  sourceType: string;
  providerName: string;
  prescriptionImageUrl: string | null;
  price: number;
  notes: string;
  createdAt: Date;
};

type DbSupply = {
  id: number;
  patientName: string;
  patientSource: string;
  supplyType: string;
  supplyName: string;
  price: number;
  notes: string;
  createdAt: Date;
};

type DbAttachment = {
  id: number;
  entityType: string;
  entityId: number;
  title: string;
  fileName: string;
  mimeType: string;
  fileKind: string;
  sizeBytes: number;
  content: string;
  originalName: string | null;
  fileUrl: string | null;
  fileType: string | null;
  module: string | null;
  entityName: string | null;
  category: string | null;
  notes: string | null;
  isPrimary: boolean;
  isDeleted: boolean;
  uploadedById: number | null;
  createdAt: Date;
  uploadedBy?: { name: string } | null;
};

type DbCaseApproval = {
  id: number;
  approvalNumber: string;
  caseId: number;
  approvalType: string;
  amount: number | null;
  daysCount: number | null;
  coveredItems: string;
  hasFinancialCap: boolean;
  reason: string;
  notes: string;
  status: string;
  approvedById: number | null;
  approvedAt: Date;
  createdAt: Date;
  approvedBy?: { name: string } | null;
};

type DbCaseExpense = {
  id: number;
  caseId: number;
  expenseType: string;
  amount: number;
  expenseDate: Date;
  recipient: string;
  notes: string;
  spentById: number | null;
  sourceType: string;
  hospitalServiceId: number | null;
  serviceName: string | null;
  isInternalService: boolean;
  beforeDiscount: number | null;
  discountPercent: number | null;
  afterDiscount: number | null;
  createdAt: Date;
  spentBy?: { name: string } | null;
};

type DbDeathExpense = {
  id: number;
  caseId: number;
  expenseType: string;
  amount: number;
  expenseDate: Date;
  notes: string;
  createdAt: Date;
};

type DbDailyCaseReport = {
  id: number;
  caseId: number;
  visitDate: Date;
  patientStatus: string;
  completedActions: string;
  newTreatments: string;
  newCosts: number;
  notes: string;
  authorId: number | null;
  createdAt: Date;
  author?: { name: string } | null;
};

type DbCaseDeathSettlement = {
  id: number;
  caseId: number;
  targetCaseId: number | null;
  actionType: string;
  remainingBeforeDeath: number;
  deathExpensesTotal: number;
  surplusAmount: number;
  deficitAmount: number;
  notes: string;
  createdById: number | null;
  createdAt: Date;
  createdBy?: { name: string } | null;
};

type DbHospitalService = {
  id: number;
  name: string;
  department: string;
  basePrice: number;
  allowDiscount: boolean;
  discountPercent: number;
  discountedPrice: number;
  isActive: boolean;
  updatedAt: Date;
  createdAt: Date;
};

type DbEmployeeAllowance = {
  id: number;
  employeeId: number;
  amount: number;
  allowanceDate: Date;
  reason: string;
  allowanceType: string;
  approvedById: number | null;
  notes: string;
  createdAt: Date;
  updatedAt?: Date;
  employee?: { name: string } | null;
  approvedBy?: { name: string } | null;
};

type DbAccountingCategory = {
  id: number;
  name: string;
  description: string;
  isActive: boolean;
  createdAt: Date;
};

type DbFoodBasketBeneficiary = {
  id: number;
  name: string;
  phone: string;
  governorate: string;
  area: string;
  socialStatus: string;
  familySize: number;
  notes: string;
  profileImageUrl: string | null;
  createdAt: Date;
};

type DbFoodBasket = {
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
  accountingCategoryId: number | null;
  preparedById: number | null;
  createdAt: Date;
  accountingCategory?: { name: string } | null;
  preparedBy?: { name: string } | null;
};

type DbFoodBasketDistribution = {
  id: number;
  beneficiaryId: number;
  basketId: number;
  responsibleEmployeeId: number | null;
  quantity: number;
  totalCost: number;
  transportCost: number;
  storageCost: number;
  purchaseCost: number;
  supportCost: number;
  distributionDate: Date;
  distributionStatus: string;
  notes: string;
  createdAt: Date;
  beneficiary?: { name: string } | null;
  basket?: { name: string } | null;
  responsibleEmployee?: { name: string } | null;
};

export function mapDbUser(user: DbUser) {
  return {
    id: user.id,
    employeeNumber: user.employeeNumber,
    name: user.name,
    username: user.username,
    phone: user.phone,
    email: user.email,
    role: user.role,
    jobTitle: user.jobTitle,
    branch: user.branch,
    department: user.department,
    employmentStatus: user.employmentStatus,
    accountStatus: user.accountStatus,
    phoneVerified: user.phoneVerified,
    firstLoginCompleted: user.firstLoginCompleted,
    mustChangePassword: user.mustChangePassword,
    approvalNotes: user.approvalNotes,
    notes: user.notes,
    verificationCode: user.verificationCode,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    profileImageUrl: user.profileImageUrl,
    createdAt: user.createdAt.toISOString(),
    permissions: user.permissions?.map(mapDbEmployeePermission) ?? [],
  };
}

export function mapDbEmployeePermission(permission: DbUserPermission) {
  return {
    id: permission.id,
    userId: permission.userId,
    module: permission.module,
    canRead: permission.canRead,
    canCreate: permission.canCreate,
    canUpdate: permission.canUpdate,
    canDelete: permission.canDelete,
    canApprove: permission.canApprove,
    canExport: permission.canExport,
    createdAt: permission.createdAt.toISOString(),
    updatedAt: permission.updatedAt.toISOString(),
  };
}

export function mapDbCase(caseItem: DbCase) {
  return {
    id: caseItem.id,
    caseNumber: caseItem.caseNumber,
    name: caseItem.name,
    caseType: caseItem.caseType,
    hospital: caseItem.hospital,
    branch: caseItem.branch,
    diagnosis: caseItem.diagnosis,
    approvedType: caseItem.approvedType,
    approvedAmount: caseItem.approvedAmount,
    usedAmount: caseItem.usedAmount,
    notes: caseItem.notes,
    profileImageUrl: caseItem.profileImageUrl,
    beneficiaryStatus: caseItem.beneficiaryStatus,
    deathDate: caseItem.deathDate?.toISOString() ?? null,
    deathNotes: caseItem.deathNotes,
    isPrisoner: caseItem.isPrisoner,
    prisonInfo:
      caseItem.isPrisoner && caseItem.prisonName && caseItem.prisonCity && caseItem.authority
        ? {
            prisonName: caseItem.prisonName,
            prisonCity: caseItem.prisonCity,
            authority: caseItem.authority,
          }
        : undefined,
    createdAt: caseItem.createdAt.toISOString(),
    approvals: caseItem.approvals?.map(mapDbCaseApproval) ?? [],
    expenses: caseItem.expenses?.map(mapDbCaseExpense) ?? [],
    deathExpenses: caseItem.deathExpenses?.map(mapDbDeathExpense) ?? [],
    dailyReports: caseItem.dailyReports?.map(mapDbDailyCaseReport) ?? [],
    deathSettlement: caseItem.settlements?.[0] ? mapDbCaseDeathSettlement(caseItem.settlements[0]) : null,
  };
}

export function mapCasePayload(body: Record<string, unknown>) {
  return {
    caseNumber: String(body.caseNumber ?? generateCaseNumber()),
    name: String(body.name ?? "").trim(),
    caseType: String(body.caseType ?? "مريض"),
    hospital: String(body.hospital ?? "").trim(),
    branch: String(body.branch ?? "").trim(),
    diagnosis: String(body.diagnosis ?? "").trim(),
    approvedType: String(body.approvedType ?? "اعتماد محدود بسقف"),
    approvedAmount: Number(body.approvedAmount ?? 0),
    usedAmount: Number(body.usedAmount ?? 0),
    notes: String(body.notes ?? "").trim(),
    profileImageUrl: String(body.profileImageUrl ?? "").trim() || null,
    beneficiaryStatus: String(body.beneficiaryStatus ?? "نشط"),
    deathDate: body.deathDate ? new Date(String(body.deathDate)) : null,
    deathNotes: String(body.deathNotes ?? "").trim() || null,
    isPrisoner: Boolean(body.isPrisoner),
    prisonName: Boolean(body.isPrisoner) ? String(body.prisonName ?? "").trim() || null : null,
    prisonCity: Boolean(body.isPrisoner) ? String(body.prisonCity ?? "").trim() || null : null,
    authority: Boolean(body.isPrisoner) ? String(body.authority ?? "").trim() || null : null,
  };
}

export function mapDbPrisoner(prisoner: DbPrisoner) {
  return {
    id: prisoner.id,
    name: prisoner.name,
    profileImageUrl: prisoner.profileImageUrl,
    prisonerNumber: prisoner.prisonerNumber,
    prisonName: prisoner.prisonName,
    prisonCity: prisoner.prisonCity,
    authority: prisoner.authority,
    treatmentReason: prisoner.treatmentReason,
    hospital: prisoner.hospital,
    diagnosis: prisoner.diagnosis,
    referredToSanaa: prisoner.referredToSanaa,
    approvedType: prisoner.approvedType,
    approvedAmount: prisoner.approvedAmount,
    usedAmount: prisoner.usedAmount,
    notes: prisoner.notes,
    createdAt: prisoner.createdAt.toISOString(),
  };
}

export function mapPrisonerPayload(body: Record<string, unknown>) {
  return {
    name: String(body.name ?? "").trim(),
    profileImageUrl: String(body.profileImageUrl ?? "").trim() || null,
    prisonerNumber: String(body.prisonerNumber ?? "").trim(),
    prisonName: String(body.prisonName ?? "").trim(),
    prisonCity: String(body.prisonCity ?? "").trim(),
    authority: String(body.authority ?? "").trim(),
    treatmentReason: String(body.treatmentReason ?? "").trim(),
    hospital: String(body.hospital ?? "").trim(),
    diagnosis: String(body.diagnosis ?? "").trim(),
    referredToSanaa: Boolean(body.referredToSanaa),
    approvedType: String(body.approvedType ?? "اعتماد محدود بسقف"),
    approvedAmount: Number(body.approvedAmount ?? 0),
    usedAmount: Number(body.usedAmount ?? 0),
    notes: String(body.notes ?? "").trim(),
  };
}

export function mapDbPharmacyRecord(record: DbPharmacyRecord) {
  return {
    id: record.id,
    caseId: record.caseId ?? undefined,
    patientName: record.patient,
    diagnosis: record.disease,
    medicineName: record.medicine,
    quantity: record.quantity,
    sourceType: record.sourceType,
    providerName: record.providerName,
    prescriptionImageUrl: record.prescriptionImageUrl,
    price: record.price,
    notes: record.notes,
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapPharmacyPayload(body: Record<string, unknown>) {
  return {
    caseId:
      body.caseId === undefined || body.caseId === null || body.caseId === ""
        ? null
        : Number(body.caseId),
    patient: String(body.patientName ?? body.patient ?? "").trim(),
    disease: String(body.diagnosis ?? body.disease ?? "").trim(),
    medicine: String(body.medicineName ?? body.medicine ?? "").trim(),
    quantity: Number(body.quantity ?? 1),
    sourceType: String(body.sourceType ?? "outside"),
    providerName: String(body.providerName ?? "").trim(),
    prescriptionImageUrl: String(body.prescriptionImageUrl ?? "").trim() || null,
    price: Number(body.price ?? 0),
    notes: String(body.notes ?? "").trim(),
  };
}

export function mapDbSupply(supply: DbSupply) {
  return {
    id: supply.id,
    patientName: supply.patientName,
    patientSource: supply.patientSource,
    supplyType: supply.supplyType,
    supplyName: supply.supplyName,
    price: supply.price,
    notes: supply.notes,
    createdAt: supply.createdAt.toISOString(),
  };
}

export function mapSupplyPayload(body: Record<string, unknown>) {
  return {
    patientName: String(body.patientName ?? "").trim(),
    patientSource: String(body.patientSource ?? "مباشر"),
    supplyType: String(body.supplyType ?? "جهاز"),
    supplyName: String(body.supplyName ?? "").trim(),
    price: Number(body.price ?? 0),
    notes: String(body.notes ?? "").trim(),
  };
}

export function mapDbAttachment(attachment: DbAttachment) {
  return {
    id: attachment.id,
    entityType: attachment.entityType,
    entityId: attachment.entityId,
    title: attachment.title,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    fileKind: attachment.fileKind,
    sizeBytes: attachment.sizeBytes,
    contentUrl: attachment.content,
    originalName: attachment.originalName,
    fileUrl: attachment.fileUrl,
    fileType: attachment.fileType,
    module: attachment.module,
    entityName: attachment.entityName,
    category: attachment.category,
    notes: attachment.notes,
    isPrimary: attachment.isPrimary,
    isDeleted: attachment.isDeleted,
    uploadedById: attachment.uploadedById,
    uploadedByName: attachment.uploadedBy?.name ?? null,
    createdAt: attachment.createdAt.toISOString(),
  };
}

export function mapAttachmentPayload(body: Record<string, unknown>) {
  return {
    entityType: String(body.entityType ?? "case"),
    entityId: Number(body.entityId ?? 0),
    title: String(body.title ?? "").trim(),
    fileName: String(body.fileName ?? "").trim(),
    mimeType: String(body.mimeType ?? "application/octet-stream"),
    fileKind: String(body.fileKind ?? "other"),
    sizeBytes: Number(body.sizeBytes ?? 0),
    content: String(body.contentUrl ?? body.content ?? ""),
    originalName: String(body.originalName ?? "").trim() || null,
    fileUrl: String(body.fileUrl ?? "").trim() || null,
    fileType: String(body.fileType ?? "").trim() || null,
    module: String(body.module ?? "cases").trim(),
    entityName: String(body.entityName ?? "").trim() || null,
    category: String(body.category ?? "other").trim(),
    notes: String(body.notes ?? "").trim() || null,
    isPrimary: Boolean(body.isPrimary),
    uploadedById: body.uploadedById ? Number(body.uploadedById) : null,
  };
}

export function mapDbCaseApproval(record: DbCaseApproval) {
  return {
    id: record.id,
    approvalNumber: record.approvalNumber,
    caseId: record.caseId,
    approvalType: record.approvalType,
    amount: record.amount,
    daysCount: record.daysCount,
    coveredItems: splitList(record.coveredItems),
    hasFinancialCap: record.hasFinancialCap,
    reason: record.reason,
    notes: record.notes,
    status: record.status,
    approvedById: record.approvedById,
    approvedByName: record.approvedBy?.name ?? null,
    approvedAt: record.approvedAt.toISOString(),
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapCaseApprovalPayload(body: Record<string, unknown>, caseId: number) {
  const approvalNumber = String(body.approvalNumber ?? generateApprovalNumber());
  const approvalType = String(body.approvalType ?? "اعتماد جزئي");
  const hasFinancialCap = Boolean(body.hasFinancialCap);

  return {
    approvalNumber,
    caseId,
    approvalType,
    amount: hasFinancialCap || body.amount ? Number(body.amount ?? 0) : null,
    daysCount: body.daysCount ? Number(body.daysCount) : null,
    coveredItems: serializeList(body.coveredItems),
    hasFinancialCap,
    reason: String(body.reason ?? "").trim(),
    notes: String(body.notes ?? "").trim(),
    status: String(body.status ?? "نشط"),
    approvedById: body.approvedById ? Number(body.approvedById) : null,
    approvedAt: body.approvedAt ? new Date(String(body.approvedAt)) : new Date(),
  };
}

export function mapDbCaseExpense(record: DbCaseExpense) {
  return {
    id: record.id,
    caseId: record.caseId,
    expenseType: record.expenseType,
    amount: record.amount,
    expenseDate: record.expenseDate.toISOString(),
    recipient: record.recipient,
    notes: record.notes,
    spentById: record.spentById,
    spentByName: record.spentBy?.name ?? null,
    sourceType: record.sourceType,
    hospitalServiceId: record.hospitalServiceId,
    serviceName: record.serviceName,
    isInternalService: record.isInternalService,
    beforeDiscount: record.beforeDiscount,
    discountPercent: record.discountPercent,
    afterDiscount: record.afterDiscount,
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapCaseExpensePayload(body: Record<string, unknown>, caseId: number) {
  return {
    caseId,
    expenseType: String(body.expenseType ?? "").trim(),
    amount: Number(body.amount ?? 0),
    expenseDate: body.expenseDate ? new Date(String(body.expenseDate)) : new Date(),
    recipient: String(body.recipient ?? "").trim(),
    notes: String(body.notes ?? "").trim(),
    spentById: body.spentById ? Number(body.spentById) : null,
    sourceType: String(body.sourceType ?? "manual").trim(),
    hospitalServiceId: body.hospitalServiceId ? Number(body.hospitalServiceId) : null,
    serviceName: String(body.serviceName ?? "").trim() || null,
    isInternalService: Boolean(body.isInternalService),
    beforeDiscount: body.beforeDiscount !== undefined && body.beforeDiscount !== ""
      ? Number(body.beforeDiscount)
      : null,
    discountPercent: body.discountPercent !== undefined && body.discountPercent !== ""
      ? Number(body.discountPercent)
      : null,
    afterDiscount: body.afterDiscount !== undefined && body.afterDiscount !== ""
      ? Number(body.afterDiscount)
      : null,
  };
}

export function mapDbDeathExpense(record: DbDeathExpense) {
  return {
    id: record.id,
    caseId: record.caseId,
    expenseType: record.expenseType,
    amount: record.amount,
    expenseDate: record.expenseDate.toISOString(),
    notes: record.notes,
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapDeathExpensePayload(body: Record<string, unknown>, caseId: number) {
  return {
    caseId,
    expenseType: String(body.expenseType ?? "").trim(),
    amount: Number(body.amount ?? 0),
    expenseDate: body.expenseDate ? new Date(String(body.expenseDate)) : new Date(),
    notes: String(body.notes ?? "").trim(),
  };
}

export function mapDbDailyCaseReport(record: DbDailyCaseReport) {
  return {
    id: record.id,
    caseId: record.caseId,
    visitDate: record.visitDate.toISOString(),
    patientStatus: record.patientStatus,
    completedActions: record.completedActions,
    newTreatments: record.newTreatments,
    newCosts: record.newCosts,
    notes: record.notes,
    authorId: record.authorId,
    authorName: record.author?.name ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapDailyCaseReportPayload(body: Record<string, unknown>, caseId: number) {
  return {
    caseId,
    visitDate: body.visitDate ? new Date(String(body.visitDate)) : new Date(),
    patientStatus: String(body.patientStatus ?? "").trim(),
    completedActions: String(body.completedActions ?? "").trim(),
    newTreatments: String(body.newTreatments ?? "").trim(),
    newCosts: Number(body.newCosts ?? 0),
    notes: String(body.notes ?? "").trim(),
    authorId: body.authorId ? Number(body.authorId) : null,
  };
}

export function mapDbCaseDeathSettlement(record: DbCaseDeathSettlement) {
  return {
    id: record.id,
    caseId: record.caseId,
    targetCaseId: record.targetCaseId,
    actionType: record.actionType,
    remainingBeforeDeath: record.remainingBeforeDeath,
    deathExpensesTotal: record.deathExpensesTotal,
    surplusAmount: record.surplusAmount,
    deficitAmount: record.deficitAmount,
    notes: record.notes,
    createdById: record.createdById,
    createdByName: record.createdBy?.name ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapCaseDeathSettlementPayload(body: Record<string, unknown>, caseId: number) {
  return {
    caseId,
    targetCaseId: body.targetCaseId ? Number(body.targetCaseId) : null,
    actionType: String(body.actionType ?? "return_to_fund"),
    remainingBeforeDeath: Number(body.remainingBeforeDeath ?? 0),
    deathExpensesTotal: Number(body.deathExpensesTotal ?? 0),
    surplusAmount: Number(body.surplusAmount ?? 0),
    deficitAmount: Number(body.deficitAmount ?? 0),
    notes: String(body.notes ?? "").trim(),
    createdById: body.createdById ? Number(body.createdById) : null,
  };
}

export function mapDbHospitalService(record: DbHospitalService) {
  return {
    id: record.id,
    name: record.name,
    department: record.department,
    basePrice: record.basePrice,
    allowDiscount: record.allowDiscount,
    discountPercent: record.discountPercent,
    discountedPrice: record.discountedPrice,
    isActive: record.isActive,
    updatedAt: record.updatedAt.toISOString(),
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapHospitalServicePayload(body: Record<string, unknown>) {
  const basePrice = Number(body.basePrice ?? 0);
  const allowDiscount =
    body.allowDiscount !== undefined
      ? Boolean(body.allowDiscount)
      : Boolean(body.discountable ?? true);
  const discountPercent = Number(body.discountPercent ?? body.discountPercentage ?? 30);
  const discountedPrice = allowDiscount
    ? basePrice - basePrice * (discountPercent / 100)
    : basePrice;

  return {
    name: String(body.name ?? "").trim(),
    department: String(body.department ?? "").trim(),
    basePrice,
    allowDiscount,
    discountPercent,
    discountedPrice,
    isActive:
      body.isActive !== undefined
        ? Boolean(body.isActive)
        : body.active === undefined
          ? true
          : Boolean(body.active),
  };
}

export function mapDbEmployeeAllowance(record: DbEmployeeAllowance) {
  const receivedAt = record.allowanceDate.toISOString();
  const month = record.allowanceDate.getMonth() + 1;
  const year = record.allowanceDate.getFullYear();

  return {
    id: record.id,
    employeeId: record.employeeId,
    employeeName: record.employee?.name ?? null,
    amount: record.amount,
    currency: "YER",
    sourceType: record.allowanceType,
    sourceName: record.reason || null,
    month,
    year,
    receivedAt,
    createdById: record.approvedById,
    createdByName: record.approvedBy?.name ?? null,
    updatedAt: record.updatedAt?.toISOString() ?? null,
    allowanceDate: record.allowanceDate.toISOString(),
    reason: record.reason,
    allowanceType: record.allowanceType,
    approvedById: record.approvedById,
    approvedByName: record.approvedBy?.name ?? null,
    notes: record.notes,
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapEmployeeAllowancePayload(body: Record<string, unknown>) {
  const receivedAt =
    body.receivedAt ??
    body.allowanceDate ??
    body.date ??
    null;

  return {
    employeeId: Number(body.employeeId ?? 0),
    amount: Number(body.amount ?? 0),
    allowanceDate: receivedAt ? new Date(String(receivedAt)) : new Date(),
    reason: String(body.reason ?? body.sourceName ?? "").trim(),
    allowanceType: String(body.allowanceType ?? body.sourceType ?? "other").trim(),
    approvedById: body.approvedById
      ? Number(body.approvedById)
      : body.createdById
        ? Number(body.createdById)
        : null,
    notes: String(body.notes ?? "").trim(),
  };
}

export function mapDbAccountingCategory(record: DbAccountingCategory) {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    isActive: record.isActive,
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapAccountingCategoryPayload(body: Record<string, unknown>) {
  return {
    name: String(body.name ?? "").trim(),
    description: String(body.description ?? "").trim(),
    isActive: body.isActive === undefined ? true : Boolean(body.isActive),
  };
}

export function mapDbFoodBasketBeneficiary(record: DbFoodBasketBeneficiary) {
  return {
    id: record.id,
    name: record.name,
    phone: record.phone,
    governorate: record.governorate,
    area: record.area,
    socialStatus: record.socialStatus,
    familySize: record.familySize,
    notes: record.notes,
    profileImageUrl: record.profileImageUrl,
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapFoodBasketBeneficiaryPayload(body: Record<string, unknown>) {
  return {
    name: String(body.name ?? "").trim(),
    phone: String(body.phone ?? "").trim(),
    governorate: String(body.governorate ?? "").trim(),
    area: String(body.area ?? "").trim(),
    socialStatus: String(body.socialStatus ?? "").trim(),
    familySize: Number(body.familySize ?? 1),
    notes: String(body.notes ?? "").trim(),
    profileImageUrl: String(body.profileImageUrl ?? "").trim() || null,
  };
}

export function mapDbFoodBasket(record: DbFoodBasket) {
  return {
    id: record.id,
    name: record.name,
    contents: record.contents,
    quantity: record.quantity,
    unitPrice: record.unitPrice,
    totalPrice: record.totalPrice,
    transportCost: record.transportCost,
    storageCost: record.storageCost,
    purchaseCost: record.purchaseCost,
    supportCost: record.supportCost,
    distributionCost: record.distributionCost,
    notes: record.notes,
    status: record.status,
    accountingCategoryId: record.accountingCategoryId,
    accountingCategoryName: record.accountingCategory?.name ?? null,
    preparedById: record.preparedById,
    preparedByName: record.preparedBy?.name ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapFoodBasketPayload(body: Record<string, unknown>) {
  return {
    name: String(body.name ?? "").trim(),
    contents: String(body.contents ?? "").trim(),
    quantity: Number(body.quantity ?? 1),
    unitPrice: Number(body.unitPrice ?? 0),
    totalPrice: Number(body.totalPrice ?? 0),
    transportCost: Number(body.transportCost ?? 0),
    storageCost: Number(body.storageCost ?? 0),
    purchaseCost: Number(body.purchaseCost ?? 0),
    supportCost: Number(body.supportCost ?? 0),
    distributionCost: Number(body.distributionCost ?? 0),
    notes: String(body.notes ?? "").trim(),
    status: String(body.status ?? "متاحة").trim(),
    accountingCategoryId: body.accountingCategoryId ? Number(body.accountingCategoryId) : null,
    preparedById: body.preparedById ? Number(body.preparedById) : null,
  };
}

export function mapDbFoodBasketDistribution(record: DbFoodBasketDistribution) {
  return {
    id: record.id,
    beneficiaryId: record.beneficiaryId,
    beneficiaryName: record.beneficiary?.name ?? null,
    basketId: record.basketId,
    basketName: record.basket?.name ?? null,
    responsibleEmployeeId: record.responsibleEmployeeId,
    responsibleEmployeeName: record.responsibleEmployee?.name ?? null,
    quantity: record.quantity,
    totalCost: record.totalCost,
    transportCost: record.transportCost,
    storageCost: record.storageCost,
    purchaseCost: record.purchaseCost,
    supportCost: record.supportCost,
    distributionDate: record.distributionDate.toISOString(),
    distributionStatus: record.distributionStatus,
    notes: record.notes,
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapFoodBasketDistributionPayload(body: Record<string, unknown>) {
  return {
    beneficiaryId: Number(body.beneficiaryId ?? 0),
    basketId: Number(body.basketId ?? 0),
    responsibleEmployeeId: body.responsibleEmployeeId ? Number(body.responsibleEmployeeId) : null,
    quantity: Number(body.quantity ?? 1),
    totalCost: Number(body.totalCost ?? 0),
    transportCost: Number(body.transportCost ?? 0),
    storageCost: Number(body.storageCost ?? 0),
    purchaseCost: Number(body.purchaseCost ?? 0),
    supportCost: Number(body.supportCost ?? 0),
    distributionDate: body.distributionDate ? new Date(String(body.distributionDate)) : new Date(),
    distributionStatus: String(body.distributionStatus ?? "موزعة"),
    notes: String(body.notes ?? "").trim(),
  };
}

export function mapEmployeePermissionPayload(body: Record<string, unknown>, userId: number) {
  return {
    userId,
    module: String(body.module ?? ""),
    canRead: Boolean(body.canRead),
    canCreate: Boolean(body.canCreate),
    canUpdate: Boolean(body.canUpdate),
    canDelete: Boolean(body.canDelete),
    canApprove: Boolean(body.canApprove),
    canExport: Boolean(body.canExport),
  };
}

export function mapDbAuditLog(record: DbAuditLog) {
  return {
    id: record.id,
    action: record.action,
    module: record.module,
    entityType: record.entityType ?? undefined,
    entityId: record.entityId ?? undefined,
    entityName: record.entityName ?? undefined,
    actorId: record.actorId ?? undefined,
    actorName: record.actorName,
    actorRole: record.actorRole ?? undefined,
    details: record.details,
    oldValues: record.oldValues,
    newValues: record.newValues,
    ipAddress: record.ipAddress,
    userAgent: record.userAgent,
    isEmergency: record.isEmergency,
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapAuditLogPayload(body: Record<string, unknown>) {
  return {
    action: String(body.action ?? "").trim(),
    module: String(body.module ?? "").trim(),
    entityType: String(body.entityType ?? "").trim() || null,
    entityId:
      body.entityId === undefined || body.entityId === null || body.entityId === ""
        ? null
        : String(body.entityId),
    entityName: String(body.entityName ?? "").trim() || null,
    actorId: body.actorId ? Number(body.actorId) : null,
    actorName: String(body.actorName ?? "مستخدم غير معروف").trim(),
    actorRole: String(body.actorRole ?? "").trim() || null,
    details: String(body.details ?? "").trim(),
    oldValues: body.oldValues ? String(body.oldValues) : null,
    newValues: body.newValues ? String(body.newValues) : null,
    ipAddress: body.ipAddress ? String(body.ipAddress) : null,
    userAgent: body.userAgent ? String(body.userAgent) : null,
    isEmergency: Boolean(body.isEmergency),
  };
}

export function mapDbSystemSettings(record: DbSystemSettings) {
  return {
    id: record.id,
    systemName: record.systemName,
    managerName: record.managerName,
    mainHospital: record.mainHospital,
    defaultDiscountPercent: record.defaultDiscountPercent,
    organizationName: record.organizationName,
    defaultGovernorate: record.defaultGovernorate,
    enabledModules: safeParseJson<Record<string, boolean>>(record.enabledModules, {}),
    generalSettings: safeParseJson<Record<string, string | boolean | number>>(record.generalSettings, {}),
    emergencyModeEnabled: record.emergencyModeEnabled,
    emergencyModeExpiresAt: record.emergencyModeExpiresAt?.toISOString() ?? null,
    emergencyActivatedById: record.emergencyActivatedById,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function mapSystemSettingsPayload(body: Record<string, unknown>) {
  return {
    systemName: String(body.systemName ?? "نظام المؤسسة الإنسانية").trim(),
    managerName: String(body.managerName ?? "محمد غالب العصيمي").trim(),
    mainHospital: String(body.mainHospital ?? "هيئة المستشفى الجمهوري بحجة").trim(),
    defaultDiscountPercent: Number(body.defaultDiscountPercent ?? 30),
    organizationName: String(body.organizationName ?? "المؤسسة الإنسانية").trim(),
    defaultGovernorate: String(body.defaultGovernorate ?? "حجة").trim(),
    enabledModules: JSON.stringify(body.enabledModules ?? {}),
    generalSettings: JSON.stringify(body.generalSettings ?? {}),
    emergencyModeEnabled: Boolean(body.emergencyModeEnabled),
    emergencyModeExpiresAt: body.emergencyModeExpiresAt
      ? new Date(String(body.emergencyModeExpiresAt))
      : null,
    emergencyActivatedById: body.emergencyActivatedById
      ? Number(body.emergencyActivatedById)
      : null,
  };
}

function splitList(value: string) {
  return value
    .split("||")
    .map((item) => item.trim())
    .filter(Boolean);
}

function serializeList(value: unknown) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean).join("||");
  }

  return String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .join("||");
}

function generateCaseNumber() {
  return `CASE-${Date.now()}`;
}

function generateApprovalNumber() {
  return `APP-${Date.now()}`;
}

function safeParseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export type DbWorkflowEvent = {
  id: number;
  type: string;
  action: string;
  status: string;
  entityId: string | null;
  entityType: string | null;
  triggeredById: number | null;
  escalatedTo: string | null;
  reason: string;
  payload: string | null;
  createdAt: Date;
  resolvedAt: Date | null;
  resolvedById: number | null;
  resolutionNote: string | null;
  triggeredBy?: { name: string } | null;
  resolvedBy?: { name: string } | null;
};

export function mapDbWorkflowEvent(record: DbWorkflowEvent) {
  return {
    id: record.id,
    type: record.type,
    action: record.action,
    status: record.status,
    entityId: record.entityId,
    entityType: record.entityType,
    triggeredById: record.triggeredById,
    triggeredByName: record.triggeredBy?.name ?? null,
    escalatedTo: record.escalatedTo,
    reason: record.reason,
    payload: safeParseJson<any>(record.payload ?? "{}", {}),
    createdAt: record.createdAt.toISOString(),
    resolvedAt: record.resolvedAt?.toISOString() ?? null,
    resolvedById: record.resolvedById,
    resolvedByName: record.resolvedBy?.name ?? null,
    resolutionNote: record.resolutionNote,
  };
}

export function mapDbPrisonerCase(record: any) {
  return {
    id: record.id,
    prisonerId: record.prisonerId,
    description: record.description,
    courtName: record.courtName || null,
    lawyerName: record.lawyerName || null,
    status: record.status || "نشط",
    lastUpdateDate: record.lastUpdateDate?.toISOString() ?? record.createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

export function mapPrisonerCasePayload(body: Record<string, unknown>, prisonerId: number) {
  return {
    prisonerId,
    description: String(body.description ?? "").trim(),
    courtName: body.courtName ? String(body.courtName).trim() : null,
    lawyerName: body.lawyerName ? String(body.lawyerName).trim() : null,
    status: String(body.status ?? "نشط").trim(),
  };
}

export function mapDbPrisonerTransaction(record: any) {
  return {
    id: record.id,
    prisonerId: record.prisonerId,
    date: record.date.toISOString(),
    type: record.type,
    amount: record.amount,
    accountId: record.accountId || null,
    accountName: record.account?.name || null,
    costCenterId: record.costCenterId || null,
    costCenterName: record.costCenter?.name || null,
    notes: record.notes || "",
  };
}

export function mapPrisonerTransactionPayload(body: Record<string, unknown>, prisonerId: number) {
  return {
    prisonerId,
    date: body.date ? new Date(String(body.date)) : new Date(),
    type: String(body.type ?? "EXPENSE").trim(),
    amount: Number(body.amount ?? 0),
    accountId: body.accountId ? Number(body.accountId) : null,
    costCenterId: body.costCenterId ? Number(body.costCenterId) : null,
    notes: String(body.notes ?? "").trim(),
  };
}

export function mapDbSupporterContribution(record: any) {
  return {
    id: record.id,
    prisonerId: record.prisonerId,
    supporterId: record.supporterId,
    supporterName: record.supporter?.name || "داعم غير معروف",
    amount: record.amount,
    notes: record.notes || "",
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapSupporterContributionPayload(body: Record<string, unknown>, prisonerId: number) {
  return {
    prisonerId,
    supporterId: Number(body.supporterId ?? 0),
    amount: Number(body.amount ?? 0),
    notes: String(body.notes ?? "").trim(),
  };
}

export function mapDbPrisonerAttachment(record: any) {
  return {
    id: record.id,
    prisonerId: record.prisonerId,
    fileUrl: record.fileUrl,
    type: record.type,
    fileName: record.fileName,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapPrisonerAttachmentPayload(body: Record<string, unknown>, prisonerId: number) {
  return {
    prisonerId,
    fileUrl: String(body.fileUrl ?? "").trim(),
    type: String(body.type ?? "أخرى").trim(),
    fileName: String(body.fileName ?? "attachment").trim(),
    mimeType: String(body.mimeType ?? "application/octet-stream").trim(),
    sizeBytes: Number(body.sizeBytes ?? 0),
  };
}

export function mapDbPrisonerLog(record: any) {
  return {
    id: record.id,
    prisonerId: record.prisonerId,
    action: record.action,
    details: record.details || "",
    createdAt: record.date?.toISOString() ?? record.createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

export function mapPrisonerLogPayload(body: Record<string, unknown>, prisonerId: number) {
  return {
    prisonerId,
    action: String(body.action ?? "").trim(),
    details: String(body.details ?? "").trim(),
    date: body.date ? new Date(String(body.date)) : new Date(),
  };
}

export function mapDbSupporter(record: any) {
  return {
    id: record.id,
    name: record.name,
    type: record.type || "فرد",
    contactInfo: record.contactInfo || record.phone || "",
    phone: record.phone || "",
    createdAt: record.createdAt.toISOString(),
  };
}

export function mapSupporterPayload(body: Record<string, unknown>) {
  return {
    name: String(body.name ?? "").trim(),
    type: String(body.type ?? "فرد").trim(),
    contactInfo: String(body.contactInfo ?? body.phone ?? "").trim(),
    phone: String(body.phone ?? body.contactInfo ?? "").trim(),
  };
}


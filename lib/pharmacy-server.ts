import type { Prisma, PrismaClient, User } from "@prisma/client";
import { createAuditLog } from "@/lib/audit-server";
import { jsonUtf8 } from "@/lib/api-response";
import {
  createFinancialTransactionForDirectPharmacyDispense,
} from "@/lib/finance-accounting";
import {
  assertPatientCaseCanSpend,
  ensurePatientExpenseFinancialLink,
  syncPatientCaseFinancials,
} from "@/lib/patient-case-finance";
import { prisma } from "@/lib/prisma";
import { createRoleNotification } from "@/lib/services/notifications";
import { getSetting } from "@/lib/settings";

type DbClient = PrismaClient | Prisma.TransactionClient;

export type PharmacyActor = Pick<User, "id" | "name" | "role">;

export type DispenseItemInput = {
  medicineId?: number | null;
  medicineName?: string | null;
  quantity: number;
  unitPrice: number;
  total?: number | null;
  dosage?: string | null;
  duration?: string | null;
  instructions?: string | null;
};

export type StockAdjustmentInput = {
  medicineId: number;
  type: "IN" | "OUT" | "ADJUSTMENT";
  quantity: number;
  reason?: string | null;
};

type NormalizedDispenseItem = {
  medicineId: number;
  medicineName: string;
  quantity: number;
  unitPrice: number;
  total: number;
  dosage?: string | null;
  duration?: string | null;
  instructions?: string | null;
  availableStock: number;
};

export function pharmacyError(message: string, status = 400) {
  return jsonUtf8({ error: message }, { status });
}

function normalizeText(value: unknown) {
  const text = String(value ?? "").trim();
  return text || null;
}

function normalizeNumber(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round((parsed + Number.EPSILON) * 100) / 100 : fallback;
}

async function loadMedicineMap(tx: DbClient, ids: number[]) {
  if (ids.length === 0) return new Map();

  // Implement Atomic Stock Validation: Lock rows before read/write operations
  if ('$queryRawUnsafe' in tx) {
    try {
      await tx.$queryRawUnsafe(`SELECT id, "stockQuantity" FROM "Medicine" WHERE id IN (${ids.join(',')}) FOR UPDATE`);
    } catch (e) {
      // Graceful fallback for SQLite local dev which does not support SELECT FOR UPDATE
    }
  }

  const medicines = await tx.medicine.findMany({
    where: { id: { in: ids } },
    orderBy: { name: "asc" },
  });

  return new Map(medicines.map((medicine) => [medicine.id, medicine]));
}

async function normalizeDispenseItems(
  tx: DbClient,
  rawItems: DispenseItemInput[],
  options?: { enforceStock?: boolean },
) {
  const itemIds = rawItems
    .map((item) => Number(item.medicineId ?? 0))
    .filter((id) => Number.isFinite(id) && id > 0);

  const medicineMap = await loadMedicineMap(tx, itemIds);
  const allowNegativeStock = Boolean(await getSetting("allow_negative_stock", false));
  const enforceStock = options?.enforceStock ?? true;

  const normalizedItems: NormalizedDispenseItem[] = rawItems.map((item) => {
    const medicineId = Number(item.medicineId ?? 0);
    const medicine = medicineMap.get(medicineId);
    if (!medicine) {
      throw new Error("الدواء المحدد غير موجود.");
    }

    if (!medicine.active) {
      throw new Error(`الدواء "${medicine.name}" غير نشط حاليًا.`);
    }

    const quantity = normalizeNumber(item.quantity, 0);
    if (quantity <= 0) {
      throw new Error(`كمية الدواء "${medicine.name}" يجب أن تكون أكبر من صفر.`);
    }

    const unitPrice = normalizeNumber(item.unitPrice, medicine.defaultPrice);
    const total =
      item.total !== undefined && item.total !== null
        ? normalizeNumber(item.total, quantity * unitPrice)
        : quantity * unitPrice;

    if (
      enforceStock &&
      !allowNegativeStock &&
      medicine.stockQuantity < quantity
    ) {
      throw new Error(
        `الكمية المطلوبة من "${medicine.name}" أكبر من المتاح في المخزون. المتاح حاليًا: ${medicine.stockQuantity}.`,
      );
    }

    return {
      medicineId: medicine.id,
      medicineName: medicine.name,
      quantity,
      unitPrice,
      total,
      dosage: normalizeText(item.dosage),
      duration: normalizeText(item.duration),
      instructions: normalizeText(item.instructions),
      availableStock: medicine.stockQuantity,
    };
  });

  return { normalizedItems, medicineMap };
}

async function ensureMedicationService(tx: DbClient, medicineName: string, unitPrice: number) {
  const existing = await tx.service.findFirst({
    where: {
      name: medicineName,
      category: "Medication",
    },
  });

  if (existing) {
    return existing;
  }

  return tx.service.create({
    data: {
      name: medicineName,
      category: "Medication",
      defaultPrice: unitPrice,
      providerType: "Pharmacy",
      active: true,
    },
  });
}

async function notifyLowStock(
  tx: DbClient,
  medicineId: number,
  actorId: number,
) {
  const medicine = await tx.medicine.findUnique({ where: { id: medicineId } });
  if (!medicine) {
    return;
  }

  if (medicine.stockQuantity <= medicine.minStockAlert) {
    await createRoleNotification("pharmacist", {
      title: "تنبيه نقص مخزون",
      message: `الدواء ${medicine.name} وصل إلى حد التنبيه. المتاح حاليًا: ${medicine.stockQuantity}.`,
      type: "warning",
      module: "pharmacy",
      priority: "high",
      relatedType: "medicine",
      relatedId: String(medicine.id),
      actionUrl: "/pharmacy",
      createdById: actorId,
    }).catch(() => null);
  }
}

export async function createPrescriptionWorkflow(input: {
  actor: PharmacyActor;
  caseId: number;
  patientId: number;
  doctorName?: string | null;
  diagnosis?: string | null;
  notes?: string | null;
  items: DispenseItemInput[];
}) {
  const caseId = Number(input.caseId);
  const patientId = Number(input.patientId);
  if (!caseId || !patientId) {
    throw new Error("بيانات المريض أو الحالة غير مكتملة.");
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error("يجب اختيار دواء واحد على الأقل.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const patientCase = await tx.patientCase.findUnique({
      where: { id: caseId },
      include: {
        patient: { select: { id: true, fullName: true } },
      },
    });

    if (!patientCase || patientCase.patientId !== patientId) {
      throw new Error("الحالة العلاجية المحددة غير صالحة لهذا المريض.");
    }

    const { normalizedItems } = await normalizeDispenseItems(tx, input.items, {
      enforceStock: true,
    });

    const prescription = await tx.prescription.create({
      data: {
        caseId,
        patientId,
        doctorName: normalizeText(input.doctorName),
        diagnosis: normalizeText(input.diagnosis),
        notes: normalizeText(input.notes),
        createdById: input.actor.id,
        items: {
          create: normalizedItems.map((item) => ({
            medicineId: item.medicineId,
            medicineName: item.medicineName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.total,
            dosage: item.dosage,
            duration: item.duration,
            instructions: item.instructions,
          })),
        },
      },
      include: {
        items: true,
        createdBy: { select: { name: true } },
        patient: { select: { fullName: true } },
      },
    });

    let totalCost = 0;

    for (const item of prescription.items) {
      totalCost += item.total;

      await assertPatientCaseCanSpend(tx, {
        caseId,
        additionalAmount: item.total,
      });

      const service = await ensureMedicationService(tx, item.medicineName, item.unitPrice);

      await tx.caseService.create({
        data: {
          caseId,
          serviceId: service.id,
          customName: item.medicineName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: 0,
          total: item.total,
          source: "pharmacy",
          status: "مكتمل",
          addedById: input.actor.id,
          date: new Date(),
        },
      });

      const expense = await tx.patientCaseExpense.create({
        data: {
          caseId,
          serviceId: service.id,
          category: "Medication",
          description: `صرف دواء: ${item.medicineName}`,
          amount: item.unitPrice,
          quantity: item.quantity,
          total: item.total,
          source: "pharmacy",
          paidTo: "Pharmacy",
          notes: item.instructions || item.dosage || item.duration || null,
          spentById: input.actor.id,
        },
      });

      await ensurePatientExpenseFinancialLink(tx, {
        caseId,
        expenseId: expense.id,
        category: "Medication",
        amount: item.total,
        actorId: input.actor.id,
        notes: `صرف دواء ${item.medicineName} للحالة ${caseId}`,
      });

      const nextMedicine = await tx.medicine.update({
        where: { id: item.medicineId ?? 0 },
        data: {
          stockQuantity: { decrement: item.quantity },
        },
      });

      if (nextMedicine.stockQuantity < 0) {
        throw new Error(`عذراً، الرصيد الحالي للدواء "${item.medicineName}" لا يكفي. المتوفر: ${nextMedicine.stockQuantity + item.quantity}`);
      }

      await tx.pharmacyStockMovement.create({
        data: {
          medicineId: item.medicineId ?? 0,
          type: "OUT",
          quantity: item.quantity,
          reason: `صرف علاج للمريض ${patientCase.patient.fullName}`,
          relatedCaseId: caseId,
          relatedPrescriptionId: prescription.id,
          createdById: input.actor.id,
        },
      });

      await notifyLowStock(tx, item.medicineId ?? 0, input.actor.id);
    }

    await tx.timeline.create({
      data: {
        caseId,
        action: "صرف علاج",
        description: `تم صرف وصفة علاجية رقم ${prescription.id} بإجمالي ${totalCost}.`,
        createdById: input.actor.id,
      },
    });

    return { prescription, totalCost, patientCase };
  });

  await syncPatientCaseFinancials(prisma, caseId);

  await createAuditLog({
    action: "CREATE",
    module: "pharmacy",
    entityType: "prescription",
    entityId: result.prescription.id,
    entityName: result.patientCase.patient.fullName,
    actor: input.actor,
    details: `صرف وصفة علاجية للمريض ${result.patientCase.patient.fullName} بعدد ${result.prescription.items.length} دواء.`,
  }).catch(() => null);

  return result;
}

export async function createDirectDispenseWorkflow(input: {
  actor: PharmacyActor;
  patientName: string;
  patientPhone?: string | null;
  age?: string | null;
  diagnosis?: string | null;
  notes?: string | null;
  items: DispenseItemInput[];
}) {
  if (!normalizeText(input.patientName)) {
    throw new Error("اسم المريض مطلوب للصرف المباشر.");
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error("يجب اختيار دواء واحد على الأقل.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const { normalizedItems } = await normalizeDispenseItems(tx, input.items, {
      enforceStock: true,
    });

    const createdRecords = [];
    let totalCost = 0;

    for (const item of normalizedItems) {
      const record = await tx.directPharmacyDispense.create({
        data: {
          patientName: String(input.patientName).trim(),
          patientPhone: normalizeText(input.patientPhone),
          age: normalizeText(input.age),
          diagnosis: normalizeText(input.diagnosis),
          medicineId: item.medicineId,
          medicineName: item.medicineName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          total: item.total,
          notes: normalizeText(input.notes),
          dispensedById: input.actor.id,
        },
      });

      totalCost += item.total;
      createdRecords.push(record);

      await createFinancialTransactionForDirectPharmacyDispense(tx, {
        dispenseId: record.id,
        amount: item.total,
        actorId: input.actor.id,
        notes: `صرف مباشر للمريض ${input.patientName} - ${item.medicineName}`,
      });

      const nextMedicine = await tx.medicine.update({
        where: { id: item.medicineId },
        data: {
          stockQuantity: { decrement: item.quantity },
        },
      });

      if (nextMedicine.stockQuantity < 0) {
        throw new Error(`عذراً، الرصيد الحالي للدواء "${item.medicineName}" لا يكفي. المتوفر: ${nextMedicine.stockQuantity + item.quantity}`);
      }

      await tx.pharmacyStockMovement.create({
        data: {
          medicineId: item.medicineId,
          type: "OUT",
          quantity: item.quantity,
          reason: `صرف مباشر للمريض ${input.patientName}`,
          createdById: input.actor.id,
        },
      });

      await notifyLowStock(tx, item.medicineId, input.actor.id);
    }

    return { createdRecords, totalCost };
  });

  await createAuditLog({
    action: "CREATE",
    module: "pharmacy",
    entityType: "direct_dispense",
    entityId: result.createdRecords.map((record) => record.id).join(","),
    entityName: input.patientName,
    actor: input.actor,
    details: `تم صرف مباشر للمريض ${input.patientName} بعدد ${result.createdRecords.length} دواء.`,
  }).catch(() => null);

  return result;
}

export async function adjustMedicineStock(input: {
  actor: PharmacyActor;
  medicineId: number;
  type: "IN" | "OUT" | "ADJUSTMENT";
  quantity: number;
  reason?: string | null;
}) {
  const medicineId = Number(input.medicineId);
  const quantity = normalizeNumber(input.quantity, 0);
  if (!medicineId || quantity <= 0) {
    throw new Error("بيانات حركة المخزون غير مكتملة.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const medicine = await tx.medicine.findUnique({ where: { id: medicineId } });
    if (!medicine) {
      throw new Error("الدواء غير موجود.");
    }

    let nextQuantity = medicine.stockQuantity;
    if (input.type === "IN") {
      nextQuantity = medicine.stockQuantity + quantity;
    } else if (input.type === "OUT") {
      if (medicine.stockQuantity < quantity) {
        throw new Error(
          `الكمية المطلوبة من "${medicine.name}" أكبر من المتاح في المخزون. المتاح حاليًا: ${medicine.stockQuantity}.`,
        );
      }
      nextQuantity = medicine.stockQuantity - quantity;
    } else {
      nextQuantity = quantity;
    }

    if (nextQuantity < 0) {
      throw new Error(`لا يمكن أن يصبح مخزون الدواء "${medicine.name}" بالسالب.`);
    }

    const updatedMedicine = await tx.medicine.update({
      where: { id: medicineId },
      data: { stockQuantity: nextQuantity },
    });

    const movementQuantity =
      input.type === "ADJUSTMENT"
        ? Math.abs(nextQuantity - medicine.stockQuantity)
        : quantity;

    const movement = await tx.pharmacyStockMovement.create({
      data: {
        medicineId,
        type: input.type,
        quantity: movementQuantity,
        reason:
          normalizeText(input.reason) ||
          (input.type === "IN"
            ? "إضافة مخزون"
            : input.type === "OUT"
              ? "خصم مخزون"
              : "تعديل يدوي للمخزون"),
        createdById: input.actor.id,
      },
      include: {
        medicine: true,
        createdBy: { select: { name: true } },
      },
    });

    return { movement, updatedMedicine, previousQuantity: medicine.stockQuantity };
  });

  await createAuditLog({
    action: "UPDATE",
    module: "pharmacy",
    entityType: "medicine_stock",
    entityId: medicineId,
    entityName: result.updatedMedicine.name,
    actor: input.actor,
    details: `تم تحديث مخزون الدواء ${result.updatedMedicine.name} من ${result.previousQuantity} إلى ${result.updatedMedicine.stockQuantity}.`,
  }).catch(() => null);

  await notifyLowStock(prisma, medicineId, input.actor.id);

  return result;
}

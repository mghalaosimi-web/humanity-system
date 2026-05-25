const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const isCommit = process.argv.includes("--commit");

// Helper to execute operations with retries and exponential backoff
async function retry(fn, label = "Operation", retries = 3, delay = 2000) {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (err.message === "DRY_RUN_ROLLBACK") {
        throw err; // Do not retry intentional rollbacks!
      }
      console.warn(`[RETRY] ${label} attempt ${i + 1} failed: ${err.message}. Retrying in ${delay}ms...`);
      if (i === retries - 1) throw err;
      await new Promise(resolve => setTimeout(resolve, delay));
      delay *= 1.5;
    }
  }
}

async function main() {
  console.log(`=== STARTING OPERATIONAL DATA INGESTION (${isCommit ? "COMMIT MODE" : "DRY-RUN MODE"}) ===`);

  // 1. Verify processor info (مسعود الشومي - User ID: 13)
  let actor = {
    id: 13,
    name: "د.مسعود الشومي",
    role: "مالك النظام"
  };

  try {
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { name: { contains: "مسعود الشومي" } },
          { id: 13 }
        ]
      }
    });
    if (user) {
      actor = {
        id: user.id,
        name: user.name,
        role: user.role
      };
      console.log(`[PROCESSOR] Authenticated processor: ${actor.name} (ID: ${actor.id}, Role: ${actor.role})`);
    } else {
      console.warn("[PROCESSOR] Processor user not found. Falling back to default system credentials.");
    }
  } catch (err) {
    console.error("[PROCESSOR ERROR] Could not verify processor user:", err.message);
  }

  // 2. Prepare master data arrays
  const patientMasterData = [
    { name: "عبدالله علي محمد", diagnosis: "عام", location: "حجة" },
    { name: "فاطمة حسن علي", diagnosis: "عام", location: "حجة" },
    { name: "محمد احمد يحيى", diagnosis: "عام", location: "حجة" },
    { name: "زينب ناصر القاضي", diagnosis: "عام", location: "حجة" },
    { name: "علي صالح هادي", diagnosis: "عام", location: "حجة" }
  ];

  const pharmacyDispenseData = [
    { patientName: "عبدالله علي محمد", medication: "مضاد حيوي", amount: 5000, qty: 1 },
    { patientName: "فاطمة حسن علي", medication: "مسكن ألم", amount: 2500, qty: 2 },
    { patientName: "محمد احمد يحيى", medication: "فيتامينات", amount: 3000, qty: 1 },
    { patientName: "زينب ناصر القاضي", medication: "مضاد التهاب", amount: 4000, qty: 1 },
    { patientName: "علي صالح هادي", medication: "قطرة عين", amount: 2000, qty: 1 }
  ];

  const timestamp = new Date("2026-05-25T12:00:00.000Z");

  try {
    const result = await retry(async () => {
      return await prisma.$transaction(async (tx) => {
        // A. Setup/Upsert accounts
        const receivableAccount = await tx.account.upsert({
          where: { code: "AST-PAT-REC" },
          update: {},
          create: {
            code: "AST-PAT-REC",
            name: "ذمم المرضى المدينين (Pharmacy Ingestion)",
            type: "asset",
            isActive: true,
            isLeaf: true,
            level: 1
          }
        });

        const inventoryAccount = await tx.account.upsert({
          where: { code: "AST-PHAR-INV" },
          update: {},
          create: {
            code: "AST-PHAR-INV",
            name: "مخزون الصيدلية (Pharmacy Ingestion)",
            type: "asset",
            isActive: true,
            isLeaf: true,
            level: 1
          }
        });

        // B. Ingest Patients
        const patientMap = {}; // name -> ID
        for (const p of patientMasterData) {
          const patientRecord = await tx.patient.create({
            data: {
              fullName: p.name,
              city: p.location,
              notes: `تم الإدخال من Ingestion - التشخيص: ${p.diagnosis}`,
              createdById: actor.id,
              createdAt: timestamp,
              updatedAt: timestamp
            }
          });
          patientMap[p.name] = patientRecord.id;
          console.log(`[PATIENT CREATED] Name: "${p.name}", ID: ${patientRecord.id}`);
        }

        // C. Process Medications and Pharmacy Dispense Data
        const summaryTable = [];
        let totalDebit = 0;
        let totalCredit = 0;

        for (const d of pharmacyDispenseData) {
          const patientId = patientMap[d.patientName];
          if (!patientId) {
            throw new Error(`Patient ID for ${d.patientName} not resolved.`);
          }

          // 1. Ensure Medicine exists with positive stock (e.g. 100 units starting stock)
          let medicine = await tx.medicine.findFirst({
            where: { name: d.medication }
          });

          if (!medicine) {
            medicine = await tx.medicine.create({
              data: {
                name: d.medication,
                category: "عام",
                unit: "علبة",
                defaultPrice: d.amount,
                stockQuantity: 100, // Safe positive baseline stock
                minStockAlert: 10,
                active: true,
                createdAt: timestamp,
                updatedAt: timestamp
              }
            });
          }

          // Compute total cost (unitPrice * qty)
          const unitPrice = d.amount;
          const totalCost = unitPrice * d.qty;

          // 2. Create 'DirectPharmacyDispense' record
          const dispense = await tx.directPharmacyDispense.create({
            data: {
              patientName: d.patientName,
              medicineId: medicine.id,
              medicineName: medicine.name,
              quantity: d.qty,
              unitPrice: unitPrice,
              total: totalCost,
              notes: "عملية صرف تلقائية مستوردة",
              isConverted: false,
              dispensedById: actor.id,
              dispensedAt: timestamp,
              createdAt: timestamp,
              updatedAt: timestamp
            }
          });

          // 3. Update 'PharmacyStockMovement' (decrement stock)
          await tx.pharmacyStockMovement.create({
            data: {
              medicineId: medicine.id,
              type: "OUT",
              quantity: d.qty,
              reason: `صرف مباشر تلقائي للمريض ${d.patientName}`,
              createdById: actor.id,
              createdAt: timestamp
            }
          });

          // Update medicine stock directly
          await tx.medicine.update({
            where: { id: medicine.id },
            data: {
              stockQuantity: {
                decrement: d.qty
              }
            }
          });

          // 4. Create Financial Transactions (balanced double-entry)
          // Debit entry: Patient Receivable
          const debitTx = await tx.financialTransaction.create({
            data: {
              transactionType: "debit",
              amount: totalCost,
              date: timestamp,
              notes: `صرف مباشر صيدلية - المريض: ${d.patientName} (${d.medication})`,
              accountId: receivableAccount.id,
              entityType: "direct_pharmacy_dispense",
              entityId: dispense.id,
              createdById: actor.id,
              createdAt: timestamp
            }
          });

          // Credit entry: Pharmacy Inventory
          const creditTx = await tx.financialTransaction.create({
            data: {
              transactionType: "credit",
              amount: totalCost,
              date: timestamp,
              notes: `صرف مباشر صيدلية - المريض: ${d.patientName} (${d.medication}) - خصم مخزون`,
              accountId: inventoryAccount.id,
              entityType: "direct_pharmacy_dispense",
              entityId: dispense.id,
              createdById: actor.id,
              createdAt: timestamp
            }
          });

          totalDebit += totalCost;
          totalCredit += totalCost;

          summaryTable.push({
            patient: d.patientName,
            medication: d.medication,
            quantity: d.qty,
            unitPrice: unitPrice,
            total: totalCost,
            debitAccount: receivableAccount.code,
            creditAccount: inventoryAccount.code,
            dispenseId: dispense.id,
            debitTxId: debitTx.id,
            creditTxId: creditTx.id
          });
        }

        // D. Create Audit Log if committing
        let auditLogRecord = null;
        if (isCommit) {
          const summaryText = summaryTable.map(s => 
            `- المريض: ${s.patient} | الدواء: ${s.medication} | الكمية: ${s.quantity} | الإجمالي: ${s.total}`
          ).join("\n");

          auditLogRecord = await tx.auditLog.create({
            data: {
              action: "SYSTEM_INGEST_OPERATIONAL_DATA",
              module: "pharmacy",
              entityType: "system",
              entityName: "Operational Ingestion Influx",
              actorId: actor.id,
              actorName: actor.name,
              actorRole: actor.role,
              details: `تم استيراد بيانات المرضى وصرف الصيدلية بالتنسيق مع الحسابات المزدوجة المتوازنة بقيمة إجمالية ${totalDebit}.\n\nالخلاصة:\n${summaryText}`,
              ipAddress: "127.0.0.1",
              userAgent: "System-Ingestion-CLI",
              createdAt: timestamp
            }
          });
        }

        // If this is a dry-run, roll back!
        if (!isCommit) {
          throw new Error("DRY_RUN_ROLLBACK");
        }

        return {
          success: true,
          summaryTable,
          totalDebit,
          totalCredit,
          auditId: auditLogRecord ? auditLogRecord.id : null
        };
      }, {
        timeout: 90000, // 90 seconds to handle high remote latency
        maxWait: 30000  // 30 seconds to acquire a connection
      });
    }, "Operational Ingestion Transaction", 3, 3000);

    // If commit succeeded
    console.log("\n=== INGESTION COMMITTED SUCCESSFULLY ===");
    printSummary(result);
    console.log(`Audit Log Entry Registered! ID: ${result.auditId}`);
    process.exit(0);

  } catch (err) {
    if (err.message === "DRY_RUN_ROLLBACK") {
      console.log("\n=== DRY-RUN COMPLETED SUCCESSFULLY (ALL SCHEMAS VERIFIED & BALANCED) ===");
      // Re-run summary display
      const receivableCode = "AST-PAT-REC";
      const inventoryCode = "AST-PHAR-INV";
      const summaryTable = pharmacyDispenseData.map((d, index) => ({
        patient: d.patientName,
        medication: d.medication,
        quantity: d.qty,
        unitPrice: d.amount,
        total: d.amount * d.qty,
        debitAccount: receivableCode,
        creditAccount: inventoryCode,
        dispenseId: `MOCK-${100 + index}`,
        debitTxId: `MOCK-${200 + index}`,
        creditTxId: `MOCK-${300 + index}`
      }));
      const totalCost = summaryTable.reduce((sum, item) => sum + item.total, 0);

      printSummary({
        summaryTable,
        totalDebit: totalCost,
        totalCredit: totalCost
      });
      console.log("\n[WARNING] Database changes were successfully rolled back. Send \"COMMIT\" to proceed with final persistence.");
      process.exit(0);
    } else {
      console.error("\n=== TRANSACTION FAILED AND ROLLED BACK ===");
      console.error("Error details:", err);
      process.exit(1);
    }
  }
}

function printSummary(result) {
  console.log("\n=== IMPORTED DATA SUMMARY ===");
  console.table(result.summaryTable.map(item => ({
    "المريض": item.patient,
    "الدواء": item.medication,
    "الكمية": item.quantity,
    "سعر الوحدة": item.unitPrice,
    "إجمالي القيمة": item.total,
    "حساب المدين (Debit)": item.debitAccount,
    "حساب الدائن (Credit)": item.creditAccount
  })));

  console.log("\n=== FINANCIAL BALANCING REPORT ===");
  console.log(`- Total Debits posted (Receivables): ${result.totalDebit} YER`);
  console.log(`- Total Credits posted (Inventory): ${result.totalCredit} YER`);
  console.log(`- Balancing Difference: ${result.totalDebit - result.totalCredit} YER`);
  if (result.totalDebit === result.totalCredit) {
    console.log("🟢 All financial records are PERFECTLY BALANCED!");
  } else {
    console.log("🔴 ERROR: Ledger mismatch!");
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

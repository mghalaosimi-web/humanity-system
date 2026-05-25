const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// Helper to execute operations with retries and exponential backoff
async function retry(fn, label = "Operation", retries = 5, delay = 2000) {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (err) {
      console.warn(`[RETRY] ${label} attempt ${i + 1} failed: ${err.message}. Retrying in ${delay}ms...`);
      if (i === retries - 1) throw err;
      await new Promise(resolve => setTimeout(resolve, delay));
      delay *= 1.5;
    }
  }
}

async function main() {
  console.log("=== STARTING SURGICAL DATA PURGE ===");

  // 1. Verify Safeguards: Retrieve the admin actor with retry
  let actor = {
    id: 1,
    name: "محمد غالب العصيمي",
    role: "مدير النظام"
  };

  try {
    const adminUser = await retry(
      () => prisma.user.findFirst({
        where: {
          role: { in: ["مدير النظام", "مالك النظام"] }
        }
      }),
      "Fetch Admin User",
      5,
      2000
    );
    if (adminUser) {
      actor = {
        id: adminUser.id,
        name: adminUser.name,
        role: adminUser.role
      };
      console.log(`[SAFEGUARD] Associated purge action with admin user: ${actor.name} (ID: ${actor.id}, Role: ${actor.role})`);
    } else {
      console.warn("[SAFEGUARD] No admin user found. Defaulting audit actor to system admin.");
    }
  } catch (err) {
    console.error("[SAFEGUARD ERROR] Failed to fetch admin user after retries:", err.message);
  }

  // 2. Count records before deleting
  const tablesToPurge = {
    patientCaseExpense: "PatientCaseExpense",
    prescriptionItem: "PrescriptionItem",
    prescription: "Prescription",
    pharmacyStockMovement: "PharmacyStockMovement",
    directPharmacyDispense: "DirectPharmacyDispense",
    caseService: "CaseService",
    timeline: "Timeline",
    patientCaseApproval: "PatientCaseApproval",
    patientCase: "PatientCase",
    patient: "Patient",
    medicine: "Medicine",
    prisonerCase: "PrisonerCase",
    prisonerTransaction: "PrisonerTransaction",
    prisonerAttachment: "PrisonerAttachment",
    prisonerLog: "PrisonerLog",
    supporterContribution: "SupporterContribution",
    prisoner: "Prisoner",
    supporter: "Supporter"
  };

  const initialCounts = {};
  for (const [key, name] of Object.entries(tablesToPurge)) {
    try {
      initialCounts[key] = await retry(
        () => prisma[key].count(),
        `Count ${name}`,
        3,
        1500
      );
      console.log(`[PRE-PURGE] ${name}: ${initialCounts[key]} records exist.`);
    } catch (err) {
      initialCounts[key] = 0;
      console.warn(`[PRE-PURGE] Could not count ${name}:`, err.message);
    }
  }

  // Count FinancialTransaction filtered by non-ledger-core-entries
  let financialTxCount = 0;
  try {
    financialTxCount = await retry(
      () => prisma.financialTransaction.count({
        where: {
          entityType: {
            in: ["patient_case_expense", "direct_pharmacy_dispense", "supporter_contribution"]
          }
        }
      }),
      "Count FinancialTransaction",
      3,
      1500
    );
    console.log(`[PRE-PURGE] FinancialTransaction (non-ledger-core-entries): ${financialTxCount} records exist.`);
  } catch (err) {
    console.warn("[PRE-PURGE] Could not count FinancialTransaction:", err.message);
  }

  // 3. Execute Purge inside atomic $transaction with retry
  console.log("\nExecuting atomic purge transaction with 45s timeout...");
  try {
    const result = await retry(async () => {
      return await prisma.$transaction(async (tx) => {
        // Clean dependent operational tables in correct dependency order
        
        // 1. PatientCaseExpense (references PatientCase)
        const deletedPatientCaseExpenses = await tx.patientCaseExpense.deleteMany({});
        
        // 2. PrescriptionItem (references Prescription)
        const deletedPrescriptionItems = await tx.prescriptionItem.deleteMany({});
        
        // 3. Prescription (references PatientCase, Patient)
        const deletedPrescriptions = await tx.prescription.deleteMany({});
        
        // 4. PharmacyStockMovement (references Medicine, PatientCase)
        const deletedStockMovements = await tx.pharmacyStockMovement.deleteMany({});
        
        // 5. DirectPharmacyDispense (references Medicine, PatientCase)
        const deletedDirectDispenses = await tx.directPharmacyDispense.deleteMany({});

        // 6. SupporterContribution (references Supporter, Prisoner)
        const deletedContributions = await tx.supporterContribution.deleteMany({});

        // 7. PrisonerTransaction (references Prisoner)
        const deletedPrisonerTx = await tx.prisonerTransaction.deleteMany({});

        // 8. PrisonerAttachment (references Prisoner)
        const deletedPrisonerAttachments = await tx.prisonerAttachment.deleteMany({});

        // 9. PrisonerLog (references Prisoner)
        const deletedPrisonerLogs = await tx.prisonerLog.deleteMany({});

        // 10. PrisonerCase (references Prisoner)
        const deletedPrisonerCases = await tx.prisonerCase.deleteMany({});

        // 11. CaseService (references PatientCase)
        const deletedCaseServices = await tx.caseService.deleteMany({});

        // 12. Timeline (references PatientCase)
        const deletedTimelines = await tx.timeline.deleteMany({});

        // 13. PatientCaseApproval (references PatientCase)
        const deletedCaseApprovals = await tx.patientCaseApproval.deleteMany({});

        // 14. PatientCase (references Patient)
        const deletedPatientCases = await tx.patientCase.deleteMany({});

        // 15. Patient
        const deletedPatients = await tx.patient.deleteMany({});

        // 16. Medicine
        const deletedMedicines = await tx.medicine.deleteMany({});

        // 17. Prisoner
        const deletedPrisoners = await tx.prisoner.deleteMany({});

        // 18. Supporter
        const deletedSupporters = await tx.supporter.deleteMany({});

        // 19. FinancialTransaction (non-ledger-core-entries)
        const deletedFinancialTransactions = await tx.financialTransaction.deleteMany({
          where: {
            entityType: {
              in: ["patient_case_expense", "direct_pharmacy_dispense", "supporter_contribution"]
            }
          }
        });

        // 20. Audit Log Event Creation
        const detailsText = `Purged records count:\n` +
          `- PatientCaseExpense: ${deletedPatientCaseExpenses.count}\n` +
          `- PrescriptionItem: ${deletedPrescriptionItems.count}\n` +
          `- Prescription: ${deletedPrescriptions.count}\n` +
          `- PharmacyStockMovement: ${deletedStockMovements.count}\n` +
          `- DirectPharmacyDispense: ${deletedDirectDispenses.count}\n` +
          `- SupporterContribution: ${deletedContributions.count}\n` +
          `- PrisonerTransaction: ${deletedPrisonerTx.count}\n` +
          `- PrisonerAttachment: ${deletedPrisonerAttachments.count}\n` +
          `- PrisonerLog: ${deletedPrisonerLogs.count}\n` +
          `- PrisonerCase: ${deletedPrisonerCases.count}\n` +
          `- CaseService: ${deletedCaseServices.count}\n` +
          `- Timeline: ${deletedTimelines.count}\n` +
          `- PatientCaseApproval: ${deletedCaseApprovals.count}\n` +
          `- PatientCase: ${deletedPatientCases.count}\n` +
          `- Patient: ${deletedPatients.count}\n` +
          `- Medicine: ${deletedMedicines.count}\n` +
          `- Prisoner: ${deletedPrisoners.count}\n` +
          `- Supporter: ${deletedSupporters.count}\n` +
          `- FinancialTransaction (operational): ${deletedFinancialTransactions.count}`;

        const auditRecord = await tx.auditLog.create({
          data: {
            action: "SYSTEM_PURGE_PRE_IMPORT",
            module: "system",
            entityType: "system",
            entityName: "Pre-Import Operational Data Purge",
            actorId: actor.id,
            actorName: actor.name,
            actorRole: actor.role,
            details: `Operational data purged: Patients, Prisoners, Pharmacy, and associated Financials. ${detailsText}`,
            oldValues: JSON.stringify(initialCounts),
            newValues: JSON.stringify({
              patientCaseExpense: deletedPatientCaseExpenses.count,
              prescriptionItem: deletedPrescriptionItems.count,
              prescription: deletedPrescriptions.count,
              pharmacyStockMovement: deletedStockMovements.count,
              directPharmacyDispense: deletedDirectDispenses.count,
              supporterContribution: deletedContributions.count,
              prisonerTransaction: deletedPrisonerTx.count,
              prisonerAttachment: deletedPrisonerAttachments.count,
              prisonerLog: deletedPrisonerLogs.count,
              prisonerCase: deletedPrisonerCases.count,
              caseService: deletedCaseServices.count,
              timeline: deletedTimelines.count,
              patientCaseApproval: deletedCaseApprovals.count,
              patientCase: deletedPatientCases.count,
              patient: deletedPatients.count,
              medicine: deletedMedicines.count,
              prisoner: deletedPrisoners.count,
              supporter: deletedSupporters.count,
              financialTransaction: deletedFinancialTransactions.count
            }),
          }
        });

        return {
          auditId: auditRecord.id,
          counts: {
            PatientCaseExpense: deletedPatientCaseExpenses.count,
            PrescriptionItem: deletedPrescriptionItems.count,
            Prescription: deletedPrescriptions.count,
            PharmacyStockMovement: deletedStockMovements.count,
            DirectPharmacyDispense: deletedDirectDispenses.count,
            SupporterContribution: deletedContributions.count,
            PrisonerTransaction: deletedPrisonerTx.count,
            PrisonerAttachment: deletedPrisonerAttachments.count,
            PrisonerLog: deletedPrisonerLogs.count,
            PrisonerCase: deletedPrisonerCases.count,
            CaseService: deletedCaseServices.count,
            Timeline: deletedTimelines.count,
            PatientCaseApproval: deletedCaseApprovals.count,
            PatientCase: deletedPatientCases.count,
            Patient: deletedPatients.count,
            Medicine: deletedMedicines.count,
            Prisoner: deletedPrisoners.count,
            Supporter: deletedSupporters.count,
            FinancialTransaction: deletedFinancialTransactions.count
          }
        };
      }, {
        timeout: 45000, // 45 seconds to avoid cloud latency timeouts
        maxWait: 15000  // 15 seconds to acquire a connection
      });
    }, "Atomic Purge Transaction", 5, 4000);

    console.log("\n=== PURGE COMPLETED SUCCESSFULLY ===");
    console.log("Deleted records per table:");
    for (const [table, count] of Object.entries(result.counts)) {
      console.log(`- ${table}: ${count} records deleted.`);
    }
    console.log(`\nAudit Log Registered! ID: ${result.auditId}`);
    
  } catch (err) {
    console.error("\n=== TRANSACTION FAILED AND ROLLED BACK ===");
    console.error("Error details:", err);
    process.exit(1);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

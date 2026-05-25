const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  console.log("=== INSPECTING DATABASE OPERATIONAL TABLES ===");
  
  const tables = [
    "patientCaseExpense",
    "patientCase",
    "patient",
    "prescription",
    "prescriptionItem",
    "medicine",
    "pharmacyStockMovement",
    "directPharmacyDispense",
    "prisoner",
    "prisonerCase",
    "prisonerTransaction",
    "prisonerAttachment",
    "prisonerLog",
    "supporter",
    "supporterContribution",
    "financialTransaction"
  ];

  for (const table of tables) {
    try {
      const count = await prisma[table].count();
      console.log(`Table ${table}: ${count} records`);
    } catch (err) {
      console.error(`Error counting ${table}: ${err.message}`);
    }
  }

  try {
    const txTypes = await prisma.financialTransaction.groupBy({
      by: ["entityType"],
      _count: {
        id: true
      }
    });
    console.log("\n=== FinancialTransaction entityType grouping ===");
    txTypes.forEach(t => {
      console.log(`entityType: "${t.entityType}", count: ${t._count.id}`);
    });
  } catch (err) {
    console.error(`Error grouping FinancialTransaction: ${err.message}`);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

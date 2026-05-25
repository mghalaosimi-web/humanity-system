const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  console.log("=== INSPECTING ACCOUNTS AND MEDICINES ===");
  try {
    const accounts = await prisma.account.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        type: true
      }
    });
    console.log(`Found ${accounts.length} accounts:`);
    accounts.forEach(a => {
      console.log(`- ID: ${a.id}, Code: "${a.code}", Name: "${a.name}", Type: "${a.type}"`);
    });
  } catch (err) {
    console.error("Error reading accounts:", err.message);
  }

  try {
    const medicines = await prisma.medicine.findMany({
      select: {
        id: true,
        name: true,
        stockQuantity: true,
        defaultPrice: true
      }
    });
    console.log(`\nFound ${medicines.length} medicines:`);
    medicines.forEach(m => {
      console.log(`- ID: ${m.id}, Name: "${m.name}", Stock: ${m.stockQuantity}, Price: ${m.defaultPrice}`);
    });
  } catch (err) {
    console.error("Error reading medicines:", err.message);
  }

  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        role: true,
        username: true
      }
    });
    console.log(`\nFound ${users.length} users:`);
    users.forEach(u => {
      console.log(`- ID: ${u.id}, Name: "${u.name}", Username: "${u.username}", Role: "${u.role}"`);
    });
  } catch (err) {
    console.error("Error reading users:", err.message);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

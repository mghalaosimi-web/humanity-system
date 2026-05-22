/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

function normalizeSqlStatements(sql) {
  return sql
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n")
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function trustedDeviceTableExists() {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT EXISTS (
      SELECT 1
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND LOWER(table_name) = LOWER('TrustedDevice')
    ) AS "exists"
  `);

  return Array.isArray(rows) && Boolean(rows[0] && rows[0].exists);
}

async function main() {
  const sqlPath = path.join(process.cwd(), "prisma", "manual", "create-trusted-devices-table.sql");

  if (!fs.existsSync(sqlPath)) {
    throw new Error(`SQL file not found: ${sqlPath}`);
  }

  const exists = await trustedDeviceTableExists();
  if (exists) {
    console.log("[init-db] TrustedDevice table already exists. No changes were needed.");
    return;
  }

  const sql = fs.readFileSync(sqlPath, "utf8");
  const statements = normalizeSqlStatements(sql);

  for (const statement of statements) {
    await prisma.$executeRawUnsafe(statement);
  }

  console.log("[init-db] TrustedDevice table and related session device support were created successfully.");
}

main()
  .catch((error) => {
    console.error("[init-db] Failed to initialize database:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { PrismaClient } from "@prisma/client";
import { normalizeArabicEncoding } from "./encoding";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function deepNormalize(obj: any): any {
  if (typeof obj === 'string') return normalizeArabicEncoding(obj);
  if (Array.isArray(obj)) return obj.map(deepNormalize);
  if (obj && typeof obj === 'object' && !(obj instanceof Date)) {
    const res: any = {};
    for (const key in obj) {
      res[key] = deepNormalize(obj[key]);
    }
    return res;
  }
  return obj;
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ["error"],
    datasources: {
      db: {
        url: process.env.DATABASE_URL,
      },
    },
  }).$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, model, args, query }) {
          const result = await query(args);
          return deepNormalize(result);
        }
      }
    }
  }) as unknown as PrismaClient; // Cast required because NextAuth/other places expect PrismaClient

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

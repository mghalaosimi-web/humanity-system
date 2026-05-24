import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { jsonUtf8 } from "@/lib/api-response";
import { mapDbPrisoner, mapPrisonerPayload } from "@/lib/db-mappers";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { normalizeArabicEncoding } from "@/lib/encoding";

export const runtime = "nodejs";

const DEFAULT_PRISONERS_LIMIT = 24;
const MAX_PRISONERS_LIMIT = 100;

function matchesEndingSoon(approvedAmount: number, usedAmount: number, approvedType: string) {
  const normalized = normalizeArabicEncoding(approvedType);
  return (
    !normalized.includes("مفتوح") &&
    !approvedType.includes("مفتوح") &&
    approvedAmount > 0 &&
    usedAmount < approvedAmount &&
    usedAmount >= approvedAmount * 0.8
  );
}

function matchesEnded(approvedAmount: number, usedAmount: number, approvedType: string) {
  const normalized = normalizeArabicEncoding(approvedType);
  return (
    !normalized.includes("مفتوح") &&
    !approvedType.includes("مفتوح") &&
    approvedAmount > 0 &&
    usedAmount >= approvedAmount
  );
}

function containsInsensitive(value: string) {
  return {
    contains: value,
    mode: "insensitive" as const,
  };
}

function buildPrisonersWhere(q: string, status: string): Prisma.PrisonerWhereInput {
  const numericSearch = Number(q);

  return {
    ...(q
      ? {
          OR: [
            { name: containsInsensitive(q) },
            { prisonerNumber: containsInsensitive(q) },
            { prisonName: containsInsensitive(q) },
            { prisonCity: containsInsensitive(q) },
            { authority: containsInsensitive(q) },
            { hospital: containsInsensitive(q) },
            { diagnosis: containsInsensitive(q) },
            { treatmentReason: containsInsensitive(q) },
            { approvedType: containsInsensitive(q) },
            { notes: containsInsensitive(q) },
            {
              cases: {
                some: {
                  OR: [
                    { description: containsInsensitive(q) },
                    { courtName: containsInsensitive(q) },
                    { lawyerName: containsInsensitive(q) },
                    { status: containsInsensitive(q) },
                    ...(Number.isFinite(numericSearch) ? [{ id: numericSearch }] : []),
                  ],
                },
              },
            },
            {
              contributions: {
                some: {
                  supporter: {
                    OR: [
                      { name: containsInsensitive(q) },
                      { phone: containsInsensitive(q) },
                      { contactInfo: containsInsensitive(q) },
                    ],
                  },
                },
              },
            },
            ...(Number.isFinite(numericSearch) ? [{ id: numericSearch }] : []),
          ],
        }
      : {}),
    ...(status === "sanaa" ? { referredToSanaa: true } : {}),
  };
}

async function fetchFilteredPrisonersWithDerivedStatus({
  q,
  status,
  take,
  skip,
}: {
  q: string;
  status: "soon" | "ended";
  take: number;
  skip: number;
}) {
  const numericSearch = Number(q);
  const searchSql = q
    ? Prisma.sql`
        AND (
          p."name" ILIKE ${`%${q}%`}
          OR p."prisonerNumber" ILIKE ${`%${q}%`}
          OR p."prisonName" ILIKE ${`%${q}%`}
          OR p."prisonCity" ILIKE ${`%${q}%`}
          OR p."authority" ILIKE ${`%${q}%`}
          OR p."hospital" ILIKE ${`%${q}%`}
          OR p."diagnosis" ILIKE ${`%${q}%`}
          OR p."treatmentReason" ILIKE ${`%${q}%`}
          OR p."approvedType" ILIKE ${`%${q}%`}
          OR p."notes" ILIKE ${`%${q}%`}
          OR EXISTS (
            SELECT 1
            FROM "PrisonerCase" pc
            WHERE pc."prisonerId" = p."id"
              AND (
                pc."description" ILIKE ${`%${q}%`}
                OR COALESCE(pc."courtName", '') ILIKE ${`%${q}%`}
                OR COALESCE(pc."lawyerName", '') ILIKE ${`%${q}%`}
                OR pc."status" ILIKE ${`%${q}%`}
                ${Number.isFinite(numericSearch) ? Prisma.sql`OR pc."id" = ${numericSearch}` : Prisma.empty}
              )
          )
          OR EXISTS (
            SELECT 1
            FROM "SupporterContribution" sc
            INNER JOIN "Supporter" s ON s."id" = sc."supporterId"
            WHERE sc."prisonerId" = p."id"
              AND (
                s."name" ILIKE ${`%${q}%`}
                OR s."phone" ILIKE ${`%${q}%`}
                OR s."contactInfo" ILIKE ${`%${q}%`}
              )
          )
          ${Number.isFinite(numericSearch) ? Prisma.sql`OR p."id" = ${numericSearch}` : Prisma.empty}
        )
      `
    : Prisma.empty;

  const statusSql =
    status === "soon"
      ? Prisma.sql`AND p."approvedAmount" > 0 AND p."usedAmount" < p."approvedAmount" AND p."usedAmount" >= p."approvedAmount" * 0.8`
      : Prisma.sql`AND p."approvedAmount" > 0 AND p."usedAmount" >= p."approvedAmount"`;

  const [records, totalRows] = await Promise.all([
    prisma.$queryRaw<Array<{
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
    }>>(Prisma.sql`
      SELECT
        p."id",
        p."name",
        p."profileImageUrl",
        p."prisonerNumber",
        p."prisonName",
        p."prisonCity",
        p."authority",
        p."treatmentReason",
        p."hospital",
        p."diagnosis",
        p."referredToSanaa",
        p."approvedType",
        p."approvedAmount",
        p."usedAmount",
        p."notes",
        p."createdAt"
      FROM "Prisoner" p
      WHERE 1 = 1
      ${searchSql}
      ${statusSql}
      ORDER BY p."createdAt" DESC
      LIMIT ${take}
      OFFSET ${skip}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS total
      FROM "Prisoner" p
      WHERE 1 = 1
      ${searchSql}
      ${statusSql}
    `),
  ]);

  return {
    records,
    total: Number(totalRows[0]?.total ?? 0),
  };
}

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "prisoners", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const pageParam = Number.parseInt(searchParams.get("page") || "", 10);
  const takeParam = Number.parseInt(searchParams.get("take") || "", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
  const take =
    Number.isFinite(takeParam) && takeParam > 0
      ? Math.min(takeParam, MAX_PRISONERS_LIMIT)
      : DEFAULT_PRISONERS_LIMIT;
  const skip = (page - 1) * take;
  try {
    const [listResult, statsRecords] = await Promise.all([
      status === "soon" || status === "ended"
        ? fetchFilteredPrisonersWithDerivedStatus({
            q,
            status,
            take,
            skip,
          })
        : Promise.all([
            prisma.prisoner.findMany({
              where: buildPrisonersWhere(q, status),
              orderBy: { createdAt: "desc" },
              skip,
              take,
              select: {
                id: true,
                name: true,
                profileImageUrl: true,
                prisonerNumber: true,
                prisonName: true,
                prisonCity: true,
                authority: true,
                treatmentReason: true,
                hospital: true,
                diagnosis: true,
                referredToSanaa: true,
                approvedType: true,
                approvedAmount: true,
                usedAmount: true,
                notes: true,
                createdAt: true,
              },
            }),
            prisma.prisoner.count({
              where: buildPrisonersWhere(q, status),
            }),
          ]).then(([records, total]) => ({ records, total })),
      prisma.prisoner.findMany({
        select: {
          referredToSanaa: true,
          approvedType: true,
          approvedAmount: true,
          usedAmount: true,
        },
      }),
    ]);

    return jsonUtf8({
      data: listResult.records.map(mapDbPrisoner),
      meta: {
        page,
        limit: take,
        total: listResult.total,
        totalPages: Math.max(1, Math.ceil(listResult.total / take)),
        count: listResult.records.length,
        stats: {
          totalPrisoners: statsRecords.length,
          referredToSanaaCount: statsRecords.filter((item) => item.referredToSanaa).length,
          nearingEndCount: statsRecords.filter((item) =>
            matchesEndingSoon(item.approvedAmount, item.usedAmount, item.approvedType),
          ).length,
          endedCount: statsRecords.filter((item) =>
            matchesEnded(item.approvedAmount, item.usedAmount, item.approvedType),
          ).length,
        },
      },
    });
  } catch (error) {
    console.error("Prisoners list error:", error);
    return jsonUtf8(
      { error: "تعذر تحميل السجناء حاليًا. يرجى المحاولة بعد لحظات." },
      { status: 500 },
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in GET:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "prisoners", "create");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const body = await request.json();
  try {
    const createdPrisoner = await prisma.prisoner.create({
      data: mapPrisonerPayload(body),
    });

    return NextResponse.json(mapDbPrisoner(createdPrisoner), { status: 201 });
  } catch (error) {
    console.error("Database error during prisoner create:", error);
    return NextResponse.json(
      { message: "حدث خطأ أثناء إضافة السجين إلى قاعدة البيانات." },
      { status: 500 },
    );
  }
  } catch (error) {
    const isPrismaError = (error && typeof error === 'object' && ('code' in error) && error.code === 'P1001') || (error instanceof Error && error.message.includes('P1001')) || (error instanceof Error && error.message.includes("Can't reach database server")) || (error instanceof Error && error.message.includes("ECONNREFUSED"));
    if (isPrismaError) {
      return NextResponse.json({ success: false, error: "تعذر الاتصال بقاعدة البيانات." }, { status: 503 });
    }
    console.error("API Error in POST:", error);
    return NextResponse.json({ success: false, error: "حدث خطأ داخلي في الخادم." }, { status: 500 });
  }
}

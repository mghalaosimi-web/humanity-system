import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
  const actor = await requireApiAccess(request, "cases", "read");
  if (actor instanceof NextResponse) {
    return actor;
  }
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() || "";
  if (query.length < 2) {
    return NextResponse.json({ data: [] });
  }
  try {
    // Search both Cases and Prisoners for autocomplete
    const [cases, prisoners] = await Promise.all([
      prisma.case.findMany({
        where: { name: { contains: query } },
        select: { id: true, name: true, branch: true, caseType: true },
        take: 10,
      }),
      prisma.prisoner.findMany({
        where: { name: { contains: query } },
        select: { id: true, name: true, prisonName: true, prisonCity: true },
        take: 10,
      }),
    ]);

    const results = [
      ...cases.map((c) => ({
        id: `case_${c.id}`,
        name: c.name,
        type: "حالة",
        details: `${c.caseType} - ${c.branch}`,
      })),
      ...prisoners.map((p) => ({
        id: `prisoner_${p.id}`,
        name: p.name,
        type: "سجين/مستفيد",
        details: `${p.prisonName} - ${p.prisonCity}`,
      })),
    ];

    // Remove duplicates by name
    const uniqueResults = Array.from(new Map(results.map((item) => [item.name, item])).values());

    return NextResponse.json({ data: uniqueResults });
  } catch (error) {
    console.error("Error searching patients:", error);
    return NextResponse.json({ message: "حدث خطأ أثناء البحث" }, { status: 500 });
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

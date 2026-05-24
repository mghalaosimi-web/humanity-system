import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { GlobalSearchService, SearchResult } from "@/lib/search";
import { AuthSession } from "@/types/auth";

export const runtime = "nodejs";

interface SearchResponseData {
  patients: SearchResult[];
  cases: SearchResult[];
  finance: SearchResult[];
  pharmacy: SearchResult[];
  services: SearchResult[];
  all: SearchResult[];
}

export async function GET(request: NextRequest) {
  try {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const typedUser = user as unknown as AuthSession;
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const limit = parseInt(searchParams.get("limit") || "20", 10);
  if (!q || q.trim().length < 1) {
    return NextResponse.json({ data: [] });
  }
  try {
    const results = await GlobalSearchService.search(q, typedUser, limit);
    
    const grouped: SearchResponseData = {
      patients: results.filter((r) => r.type === "patient"),
      cases: results.filter((r) => r.type === "case"),
      finance: results.filter((r) => r.type === "finance"),
      pharmacy: results.filter((r) => r.type === "pharmacy"),
      services: results.filter((r) => r.type === "service"),
      all: results,
    };

    return NextResponse.json({ data: grouped });
  } catch (err) {
    console.error("Search Error:", err);
    return NextResponse.json({ error: "فشل البحث" }, { status: 500 });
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


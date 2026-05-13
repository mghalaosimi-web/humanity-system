import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/guards";
import { GlobalSearchService } from "@/lib/search";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const user = await requireAuth(request).catch(() => null);
  if (user instanceof NextResponse || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const limit = parseInt(searchParams.get("limit") || "5");

  if (!q || q.trim().length < 1) {
    return NextResponse.json({ data: [] });
  }

  try {
    const results = await GlobalSearchService.search(q, user, limit);
    
    // Group results by type if needed, or just return flat array
    const grouped = {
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
}

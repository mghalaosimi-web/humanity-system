import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    name: "humanity-system",
    status: "ok",
    database: "prisma-sqlite-ready-for-postgresql",
    modules: ["users", "cases", "prisoners", "pharmacy", "supplies"],
  });
}

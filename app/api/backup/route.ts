import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/guards";
import { exec } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

// Promisify exec for async/await usage
const execAsync = promisify(exec);

export const runtime = "nodejs";

// Supabase details would usually come from environment variables
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const DB_URL = process.env.DATABASE_URL || "";

// Simple in-memory rate limiting map
// In production, use Redis or a proper rate limiting service
const rateLimits = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const limitWindowMs = 60 * 1000; // 1 minute
  const maxRequests = 100;

  const userLimit = rateLimits.get(ip);
  if (!userLimit || now > userLimit.resetTime) {
    rateLimits.set(ip, { count: 1, resetTime: now + limitWindowMs });
    return true;
  }

  if (userLimit.count >= maxRequests) {
    return false;
  }

  userLimit.count++;
  return true;
}

export async function POST(request: NextRequest) {
  // 1. Basic Rate Limiting
  const ip = request.headers.get("x-forwarded-for") || "unknown";
  if (!checkRateLimit(ip)) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  // 2. Authentication & Authorization (Backend is the source of truth)
  const authHeader = request.headers.get("authorization");
  if (authHeader === `Bearer ${process.env.CRON_SECRET}`) {
    // Allowed by Vercel Cron
  } else {
    const user = await getAuthenticatedUser(request);
    if (user instanceof NextResponse) return user;

    // Only Super Admins can trigger backups
    const isSuperAdmin = user.role === "مدير النظام" || user.role === "مالك النظام";
    const hasSettingsPermission = (user.permissions ?? []).some((p) => p.module === "settings" && p.canCreate);

    if (!isSuperAdmin && !hasSettingsPermission) {
      return NextResponse.json({ error: "Unauthorized. Insufficient permissions." }, { status: 403 });
    }
  }

  try {
    // Note: For pg_dump to work, PostgreSQL client tools must be installed on the server
    // Parse DATABASE_URL for pg_dump format or use it directly if supported
    const dateStr = new Date().toISOString().split('T')[0];
    const uniqueId = crypto.randomBytes(4).toString('hex');
    const fileName = `backup-${dateStr}-${uniqueId}.sql.gz`;
    const tempFilePath = path.join(process.cwd(), "tmp", fileName);

    // Ensure tmp directory exists
    await fs.mkdir(path.join(process.cwd(), "tmp"), { recursive: true });

    // Execute pg_dump and gzip
    // This assumes pg_dump is available in the system PATH
    const command = `pg_dump "${DB_URL}" | gzip > "${tempFilePath}"`;
    
    await execAsync(command);

    // Optional: Upload to Supabase Storage if configured
    if (SUPABASE_URL && SUPABASE_KEY) {
      const fileBuffer = await fs.readFile(tempFilePath);
      
      const uploadRes = await fetch(`${SUPABASE_URL}/storage/v1/object/backups/${fileName}`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${SUPABASE_KEY}`,
          "Content-Type": "application/gzip",
        },
        body: fileBuffer
      });

      if (!uploadRes.ok) {
        console.error("Supabase upload failed:", await uploadRes.text());
        throw new Error("Failed to upload backup to secure storage.");
      }
    }

    // Clean up local temp file
    await fs.unlink(tempFilePath).catch(console.error);

    return NextResponse.json({ 
      success: true, 
      message: "Backup completed successfully.",
      fileName 
    });

  } catch (error: any) {
    console.error("Backup creation error:", error);
    // Do not expose internal details
    return NextResponse.json({ error: "An internal error occurred during backup creation." }, { status: 500 });
  }
}

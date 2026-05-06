import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, decodeSessionCookie } from "@/lib/session";

const ALLOWED_ORIGINS = [
  "https://humanity-system.vercel.app",
];

function isOriginAllowed(origin: string | null) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (origin.startsWith("http://localhost:")) return true;
  if (origin === "http://localhost") return true;
  return false;
}

const PUBLIC_PATHS = [
  "/login",
  "/onboarding",
];

const API_PUBLIC_PATHS = [
  "/api/login",
  "/api/auth/login",
  "/api/auth/send-code",
  "/api/auth/verify-code",
];

const protectedPaths = [
  "/cases",
  "/chat",
  "/prisoners",
  "/finance",
  "/pharmacy",
  "/supplies",
  "/employees",
  "/notifications",
  "/reports",
  "/settings",
  "/ai",
  "/assistant",
  "/activity",
  "/onboarding",
  "/account-status",
  "/food-baskets",
  "/hospital-services",
];

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const origin = request.headers.get("origin");

  // Handle preflight requests
  if (request.method === "OPTIONS") {
    if (isOriginAllowed(origin)) {
      return new NextResponse(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin!,
          "Access-Control-Allow-Credentials": "true",
          "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, Accept",
        },
      });
    }
  }

  // Define a helper to add CORS headers to the response
  const addCorsHeaders = (res: NextResponse) => {
    if (isOriginAllowed(origin)) {
      res.headers.set("Access-Control-Allow-Origin", origin!);
      res.headers.set("Access-Control-Allow-Credentials", "true");
      res.headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
      res.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, Accept");
    }
    return res;
  };

  // Allow public paths
  if (PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  // Allow public API paths
  if (API_PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    return addCorsHeaders(NextResponse.next());
  }

  // Check if it's a protected path
  const isProtectedPath = protectedPaths.some((path) => pathname.startsWith(path));

  // For root path, check session
  if (pathname === "/") {
    const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await decodeSessionCookie(sessionCookie);

    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  }

  // For protected paths, require authentication
  if (isProtectedPath) {
    const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await decodeSessionCookie(sessionCookie);

    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  }

  // For API routes, let guards.ts handle authorization
  if (pathname.startsWith("/api/")) {
    // Allow static files and Next.js internals
    if (
      pathname.startsWith("/_next") ||
      pathname.startsWith("/static") ||
      pathname.includes(".")
    ) {
      return NextResponse.next();
    }

    // For protected API routes, return 401 if no session
    const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await decodeSessionCookie(sessionCookie);

    if (!session) {
      return addCorsHeaders(NextResponse.json(
        { message: "يجب تسجيل الدخول أولاً." },
        { status: 401 },
      ));
    }

    return addCorsHeaders(NextResponse.next());
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};

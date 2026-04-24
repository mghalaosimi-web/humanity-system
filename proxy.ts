import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, decodeSessionCookie } from "@/lib/session";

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
  "/prisoners",
  "/finance",
  "/pharmacy",
  "/supplies",
  "/employees",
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

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Allow public paths
  if (PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  // Allow public API paths
  if (API_PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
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
      return NextResponse.json(
        { message: "يجب تسجيل الدخول أولاً." },
        { status: 401 },
      );
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};

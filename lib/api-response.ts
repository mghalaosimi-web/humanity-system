import { NextResponse } from "next/server";

type JsonInit = ResponseInit;

export function jsonUtf8<T>(body: T, init?: JsonInit) {
  const response = NextResponse.json(body, init);
  response.headers.set("Content-Type", "application/json; charset=utf-8");
  return response;
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code || `ERR_API_${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
  }
}

export function handleApiError(error: unknown, fallbackMessage = "حدث خطأ غير متوقع في الخادم") {
  console.error("API Error caught by centralized handler:", error);

  if (error instanceof ApiError) {
    return jsonUtf8(
      { error: error.message, code: error.code },
      { status: error.status }
    );
  }

  // Handle generic / system errors
  const isPrismaError =
    (error && typeof error === "object" && "code" in error && (error as any).code === "P1001") ||
    (error instanceof Error && error.message.includes("P1001")) ||
    (error instanceof Error && error.message.includes("Can't reach database server")) ||
    (error instanceof Error && error.message.includes("ECONNREFUSED"));

  if (isPrismaError) {
    return jsonUtf8(
      { error: "تعذر الاتصال بقاعدة البيانات. يرجى مراجعة خادم النظام.", code: "ERR_DB_P1001" },
      { status: 503 }
    );
  }

  const genericCode = `ERR_API_${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
  
  // Mask stack traces in production environment
  const isDev = process.env.NODE_ENV === "development";
  const errorMessage = error instanceof Error && isDev ? error.message : fallbackMessage;

  return jsonUtf8(
    { error: errorMessage, code: genericCode },
    { status: 500 }
  );
}

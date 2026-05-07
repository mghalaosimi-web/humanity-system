import { NextResponse } from "next/server";

type JsonInit = ResponseInit;

export function jsonUtf8<T>(body: T, init?: JsonInit) {
  const response = NextResponse.json(body, init);
  response.headers.set("Content-Type", "application/json; charset=utf-8");
  return response;
}

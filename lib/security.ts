import type { AppUser } from "@/types/auth";

const encoder = new TextEncoder();

export async function hashPassword(password: string, salt: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(`${salt}:${password}`),
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifyPassword(user: AppUser, password: string) {
  if (!user.passwordSalt || !user.passwordHash) {
    return false;
  }

  const nextHash = await hashPassword(password, user.passwordSalt);
  return timingSafeEqual(nextHash, user.passwordHash);
}

export function createSessionToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);

  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(first: string, second: string) {
  if (first.length !== second.length) {
    return false;
  }

  let result = 0;
  for (let index = 0; index < first.length; index += 1) {
    result |= first.charCodeAt(index) ^ second.charCodeAt(index);
  }

  return result === 0;
}

import { createHash } from "node:crypto";
import { compare, hash } from "bcryptjs";

const PASSWORD_ROUNDS = 12;

export async function hashPassword(password: string) {
  return hash(password, PASSWORD_ROUNDS);
}

export async function verifyPasswordHash(password: string, passwordHash: string) {
  if (!passwordHash) {
    return false;
  }

  if (passwordHash.startsWith("$2")) {
    return compare(password, passwordHash);
  }

  return false;
}

export function createLegacyPasswordHash(username: string, password: string) {
  return createHash("sha256")
    .update(`humanity-system:v1:${username.trim().toLowerCase()}:${password}`)
    .digest("hex");
}

export async function verifyPasswordWithFallback(username: string, password: string, passwordHash: string) {
  if (!passwordHash) {
    return { valid: false, needsRehash: false };
  }

  if (passwordHash.startsWith("$2")) {
    return {
      valid: await compare(password, passwordHash),
      needsRehash: false,
    };
  }

  const valid = createLegacyPasswordHash(username, password) === passwordHash;
  return {
    valid,
    needsRehash: valid,
  };
}

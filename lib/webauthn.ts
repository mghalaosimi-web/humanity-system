// Placeholder utilities and types for WebAuthn (Phase 1)
// This file intentionally contains only helper types and encoding utilities.
// No verification or runtime WebAuthn logic is implemented here yet.

export type WebAuthnCredentialRecord = {
  id: number;
  userId: number;
  credentialId: string; // base64url
  publicKey: string; // stored in base64 or COSE format
  transports?: string | null; // JSON string of transports
  attestationType?: string | null;
  signCount?: number | null;
  name?: string | null; // user-friendly device name
  createdAt?: string | null;
  lastUsedAt?: string | null;
  revoked?: boolean;
  deviceMeta?: string | null; // userAgent or metadata (NO BIOMETRIC DATA)
  trusted?: boolean;
  trustedExpiresAt?: string | null;
};

export type WebAuthnChallengeRecord = {
  id: number;
  challenge: string; // base64url
  purpose: "registration" | "authentication" | string;
  userId?: number | null;
  payload?: Record<string, unknown> | null;
  expiresAt: string;
  createdAt?: string | null;
};

// Base64url helpers — small, safe helpers used by WebAuthn plumbing later
export function base64UrlEncode(buffer: Uint8Array | ArrayBuffer) {
  let bytes: Uint8Array;
  if (buffer instanceof ArrayBuffer) bytes = new Uint8Array(buffer);
  else bytes = buffer;
  let str = "";
  for (const byte of bytes) {
    str += String.fromCharCode(byte);
  }
  const base64 = typeof btoa !== "undefined" ? btoa(str) : Buffer.from(bytes).toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

export function base64UrlDecode(input: string) {
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = base64.length % 4 === 0 ? 0 : 4 - (base64.length % 4);
  const padded = base64 + "=".repeat(pad);
  const binary = typeof atob !== "undefined" ? atob(padded) : Buffer.from(padded, "base64").toString("binary");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Generate a random challenge (to be replaced with stronger server-side implementation)
export function generateChallenge(length = 32) {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const buf = new Uint8Array(length);
    crypto.getRandomValues(buf);
    return base64UrlEncode(buf);
  }
  // Fallback (server-side Node will replace this with secure random)
  const arr = new Uint8Array(length);
  for (let i = 0; i < length; i++) arr[i] = Math.floor(Math.random() * 256);
  return base64UrlEncode(arr);
}

// Placeholder: encode credential id for frontend usage
export function encodeCredentialId(raw: ArrayBuffer | Uint8Array) {
  return base64UrlEncode(raw);
}

// TODO: Phase 2+ implement full verification using @simplewebauthn/server

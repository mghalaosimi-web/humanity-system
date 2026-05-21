/**
 * lib/google-drive.ts
 *
 * Google Drive integration foundation.
 * This module uploads backup files to a Google Drive folder using OAuth2
 * refresh-token flow via the Google Drive REST API v3.
 *
 * REQUIRED environment variables (all must be set to enable Drive uploads):
 *   GOOGLE_DRIVE_CLIENT_ID      — OAuth2 Client ID from GCP
 *   GOOGLE_DRIVE_CLIENT_SECRET  — OAuth2 Client Secret from GCP
 *   GOOGLE_DRIVE_REFRESH_TOKEN  — Long-lived refresh token
 *   GOOGLE_DRIVE_FOLDER_ID      — Target folder ID in Drive (optional; omit to upload to root)
 *
 * If any of the required vars are missing, all operations return { success: false, reason: 'not_configured' }.
 * Drive errors never propagate to callers — they are caught and logged internally.
 */

export interface GoogleDriveUploadResult {
  success: boolean;
  fileId?: string;
  reason?: string;
}

const OAUTH2_TOKEN_URL = "https://oauth2.googleapis.com/token";
const DRIVE_UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";

/**
 * Returns true when all required Drive environment variables are present.
 */
export function isGoogleDriveConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_DRIVE_CLIENT_ID &&
      process.env.GOOGLE_DRIVE_CLIENT_SECRET &&
      process.env.GOOGLE_DRIVE_REFRESH_TOKEN,
  );
}

/**
 * Exchange the refresh token for a short-lived access token.
 */
async function getAccessToken(): Promise<string> {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_DRIVE_CLIENT_ID!,
    client_secret: process.env.GOOGLE_DRIVE_CLIENT_SECRET!,
    refresh_token: process.env.GOOGLE_DRIVE_REFRESH_TOKEN!,
    grant_type: "refresh_token",
  });

  const res = await fetch(OAUTH2_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google OAuth2 token refresh failed: ${res.status} — ${body}`);
  }

  const json = (await res.json()) as { access_token: string };
  return json.access_token;
}

/**
 * Upload a file buffer to Google Drive using multipart upload.
 *
 * @param fileName   - The filename to store in Drive
 * @param content    - Raw file content (Buffer)
 * @param mimeType   - MIME type (default: application/octet-stream)
 */
export async function uploadToGoogleDrive(
  fileName: string,
  content: Buffer,
  mimeType = "application/octet-stream",
): Promise<GoogleDriveUploadResult> {
  if (!isGoogleDriveConfigured()) {
    return { success: false, reason: "not_configured" };
  }

  try {
    const accessToken = await getAccessToken();

    const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
    const metadata: Record<string, unknown> = {
      name: fileName,
    };
    if (folderId) {
      metadata.parents = [folderId];
    }

    // Build multipart/related body manually
    const boundary = `boundary_${Date.now().toString(16)}`;
    const metaPart = [
      `--${boundary}`,
      "Content-Type: application/json; charset=UTF-8",
      "",
      JSON.stringify(metadata),
      "",
    ].join("\r\n");

    const filePart = [`--${boundary}`, `Content-Type: ${mimeType}`, "", ""].join("\r\n");
    const closingBoundary = `\r\n--${boundary}--`;

    const metaBuffer = Buffer.from(metaPart, "utf8");
    const filePartBuffer = Buffer.from(filePart, "utf8");
    const closingBuffer = Buffer.from(closingBoundary, "utf8");

    const bodyBuffer = Buffer.concat([metaBuffer, filePartBuffer, content, closingBuffer]);

    const res = await fetch(DRIVE_UPLOAD_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
        "Content-Length": String(bodyBuffer.length),
      },
      body: bodyBuffer,
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Google Drive upload failed: ${res.status} — ${body}`);
    }

    const json = (await res.json()) as { id: string };
    return { success: true, fileId: json.id };
  } catch (err) {
    console.error("[google-drive] Upload error:", err);
    return { success: false, reason: err instanceof Error ? err.message : String(err) };
  }
}

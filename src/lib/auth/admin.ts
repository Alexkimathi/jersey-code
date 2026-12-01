import { verifyAdminToken, type AdminTokenPayload } from "./jwt";

/**
 * Drop-in replacement for all verifyAdmin() functions in API routes.
 * Verifies the JWT and returns the decoded admin payload, or null if invalid.
 */
export async function getAdminFromToken(
  token: string
): Promise<AdminTokenPayload | null> {
  return verifyAdminToken(token);
}

"use client";

/** Returns the stored JWT token from localStorage, or null. Client-side only. */
export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("admin_token");
}

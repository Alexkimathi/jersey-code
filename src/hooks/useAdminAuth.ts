"use client";

import { useAuth } from "@/app/providers";

export function useAdminAuth() {
  const { user, isLoading } = useAuth();

  // Build a minimal AdminUser from the JWT payload (no extra DB round-trip needed)
  const adminUser = user
    ? {
        id: user.id,
        email: user.email,
        role: user.role,
        full_name: null as string | null,
        created_at: "",
      }
    : null;

  const permissions =
    user?.role === "super_admin"
      ? { can_create: true, can_edit: true, can_hide: true }
      : (user?.permissions ?? null);

  return { user, adminUser, permissions, isLoading };
}

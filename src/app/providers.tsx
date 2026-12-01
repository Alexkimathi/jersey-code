"use client";

import { decodeJwt } from "jose";
import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export interface AdminPayload {
  id: string;
  email: string;
  role: "super_admin" | "admin";
  permissions?: {
    can_create: boolean;
    can_edit: boolean;
    can_hide: boolean;
  } | null;
}

type AuthContextType = {
  user: AdminPayload | null;
  session: { access_token: string } | null;
  isLoading: boolean;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AdminPayload | null>(null);
  const [session, setSession] = useState<{ access_token: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (token) {
      try {
        const payload = decodeJwt(token) as AdminPayload & { exp?: number };
        if (payload.exp && payload.exp * 1000 > Date.now()) {
          setUser({
            id: payload.id,
            email: payload.email,
            role: payload.role,
            permissions: payload.permissions,
          });
          setSession({ access_token: token });
        } else {
          localStorage.removeItem("admin_token");
        }
      } catch {
        localStorage.removeItem("admin_token");
      }
    }
    setIsLoading(false);
  }, []);

  const signOut = () => {
    localStorage.removeItem("admin_token");
    setUser(null);
    setSession(null);
    router.push("/admin/login");
  };

  return (
    <AuthContext.Provider value={{ user, session, isLoading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

/** Backward-compatible alias — components that called useSupabase() for auth state still work. */
export function useSupabase() {
  return useAuth();
}

/** @deprecated Use AuthProvider */
export const SupabaseProvider = AuthProvider;
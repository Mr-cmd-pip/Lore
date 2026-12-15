"use client";
import type { User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useStore } from "../store";
import { getSupabase } from "./browser";
import { cloudConfigured } from "./config";
import { supabaseAdapter } from "./supabaseAdapter";
import type { CloudClient } from "./sync";

interface AuthCtx {
  configured: boolean;
  /** Configured and not in Private mode. */
  available: boolean;
  user: User | null;
  loading: boolean;
  client: CloudClient | null;
  signInEmail(email: string): Promise<string | null>;
  signInOAuth(provider: "google" | "github"): Promise<string | null>;
  signOut(): Promise<void>;
  deleteAccount(): Promise<string | null>;
}
const C = createContext<AuthCtx | null>(null);
export const useAuth = () => {
  const c = useContext(C);
  if (!c) throw new Error("AuthProvider missing");
  return c;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const { mode, ready } = useStore();
  const sb = useMemo(() => (ready ? getSupabase(mode) : null), [mode, ready]);
  const [user, setUser] = useState<User | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!sb) return;
    const { data } = sb.auth.onAuthStateChange((_e, session) => { setUser(session?.user ?? null); setLoaded(true); }); // fires INITIAL_SESSION immediately
    return () => data.subscription.unsubscribe();
  }, [sb]);

  const redirectTo = () => `${location.origin}/auth/callback`;
  const signInEmail = useCallback(async (email: string) => {
    if (!sb) return "Sign-in isn't available.";
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
    return error ? error.message : null;
  }, [sb]);
  // Signing in with GitHub asks for identity scopes only. Connecting GitHub *activity* is a separate authorization (Settings → Integrations).
  const signInOAuth = useCallback(async (provider: "google" | "github") => {
    if (!sb) return "Sign-in isn't available.";
    const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: redirectTo(), scopes: provider === "github" ? "read:user user:email" : undefined } });
    return error ? error.message : null;
  }, [sb]);
  const signOut = useCallback(async () => { await sb?.auth.signOut(); setUser(null); }, [sb]);
  const deleteAccount = useCallback(async () => {
    const res = await fetch("/api/account/delete", { method: "POST" });
    if (res.ok) { await sb?.auth.signOut(); setUser(null); return null; }
    return ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Could not delete the account.";
  }, [sb]);

  const value = useMemo<AuthCtx>(() => ({
    configured: cloudConfigured(), available: !!sb, user: sb ? user : null, loading: !!sb && !loaded,
    client: sb ? supabaseAdapter(sb) : null, signInEmail, signInOAuth, signOut, deleteAccount,
  }), [sb, user, loaded, signInEmail, signInOAuth, signOut, deleteAccount]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

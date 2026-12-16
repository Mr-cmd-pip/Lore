export type Channel = "development" | "beta" | "production";
/** NEXT_PUBLIC_LORE_CHANNEL, else "development" under `next dev`/tests and "beta" in any production build. */
export const channel = (): Channel => {
  const c = process.env.NEXT_PUBLIC_LORE_CHANNEL;
  return c === "development" || c === "beta" || c === "production" ? c : process.env.NODE_ENV === "production" ? "beta" : "development";
};
const hasSupabase = () => !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
/** Beta and production builds keep every cloud feature off until the operator sets NEXT_PUBLIC_LORE_CLOUD=verified, i.e. after the live auth/RLS checklist in docs/SUPABASE.md has passed. */
export const cloudVerified = () => channel() === "development" || process.env.NEXT_PUBLIC_LORE_CLOUD === "verified";

/** True only when a Supabase project is configured AND this build is allowed to use it. Guest mode never depends on this. */
export const cloudConfigured = () => hasSupabase() && cloudVerified();

/** Why cloud features are or aren't on, in words fit for the UI. */
export function cloudStatus(): { state: "on" | "held-back" | "unconfigured"; message: string } {
  if (cloudConfigured()) return { state: "on", message: "Accounts, sync and sharing are available." };
  if (hasSupabase()) return { state: "held-back", message: "Accounts, sync and public share links are switched off in this beta: they haven't been verified against a live backend yet. Everything else works without them, and your data stays on this device." };
  return { state: "unconfigured", message: "Accounts, sync and public share links aren't set up on this deployment. Everything else works without them, and your data stays on this device." };
}

export type Mode = "guest" | "private" | "account";

/** The single gate for every cloud call. Private mode blocks everything, including sign-in. */
export const cloudAllowed = (mode: Mode, configured = cloudConfigured()) => configured && mode !== "private";

/** Cloud writes additionally need an explicit opt-in to account sync. */
export const mayUpload = (mode: Mode, signedIn: boolean, configured = cloudConfigured()) => configured && mode === "account" && signedIn;

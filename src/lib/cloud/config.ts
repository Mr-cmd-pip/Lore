/** True only when a Supabase project is configured. Guest mode never depends on this. */
export const cloudConfigured = () => !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export type Mode = "guest" | "private" | "account";

/** The single gate for every cloud call. Private mode blocks everything, including sign-in. */
export const cloudAllowed = (mode: Mode, configured = cloudConfigured()) => configured && mode !== "private";

/** Cloud writes additionally need an explicit opt-in to account sync. */
export const mayUpload = (mode: Mode, signedIn: boolean, configured = cloudConfigured()) => configured && mode === "account" && signedIn;

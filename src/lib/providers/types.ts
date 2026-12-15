export interface ProviderAdapter {
  id: "github" | "spotify" | "discord";
  label: string;
  /** "available": works when the server has credentials. "export-only": we deliberately do not offer a direct connection. */
  status: "available" | "export-only";
  authorization: { method: "oauth2-pkce" | "oauth2" | "none"; authorizeUrl?: string; tokenUrl?: string; scopes: string[] };
  /** What the user is agreeing to, in plain words. */
  permissions: string[];
  metrics: string[];
  historicalCoverage: string;
  sync: string;
  rateLimits: string;
  tokenRefresh: string;
  errors: string;
  disconnect: string;
  /** Shown when a direct connection can't supply enough history. */
  recommendExport?: string;
  envVars: string[];
}

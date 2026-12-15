# Sign-in and integrations: setup

Two separate things, deliberately kept apart:

| | Purpose | Where |
|---|---|---|
| **Authentication** | Prove who you are to Lore (magic link, Google, GitHub) | Supabase Auth |
| **Integration** | Let Lore read *your GitHub activity* | `/api/integrations/github/*` (Lore's own OAuth flow) |

Signing in with GitHub requests only `read:user user:email`. It never grants access to activity. Connecting GitHub activity is a second, explicit consent in Settings.

All of this is optional. Without any credentials Lore runs in guest mode and every route below fails closed (HTTP 501 / redirects).

## 1. Environment (`.env.local`, never committed)
See `.env.example`. Required for accounts: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`. Required for the GitHub integration: `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `TOKEN_ENCRYPTION_KEY` (`openssl rand -base64 32`). Only `NEXT_PUBLIC_*` values reach the browser.

## 2. Supabase Auth providers (sign-in)
Dashboard → Authentication → Providers.
- **Email**: enable; magic link works out of the box (configure SMTP for production volume).
- **Google**: Google Cloud Console → APIs & Services → Credentials → OAuth client (Web). Authorized redirect URI = `https://<project-ref>.supabase.co/auth/v1/callback`. Paste client ID/secret into Supabase.
- **GitHub (sign-in)**: GitHub → Settings → Developer settings → OAuth Apps → New. Callback URL = `https://<project-ref>.supabase.co/auth/v1/callback`. Paste client ID/secret into Supabase. *Use a different OAuth app from the integration below.*
- URL configuration: Site URL = `NEXT_PUBLIC_SITE_URL`; Redirect URLs include `<site>/auth/callback` (and `http://localhost:3000/auth/callback` for dev).

## 3. GitHub integration (activity)
GitHub → Settings → Developer settings → OAuth Apps → New OAuth App (a second one).
- Homepage URL: your site. Authorization callback URL: `<NEXT_PUBLIC_SITE_URL>/api/integrations/github/callback` (one app per environment; GitHub allows one callback URL on OAuth Apps).
- Put the ID/secret in `GITHUB_OAUTH_CLIENT_ID` / `GITHUB_OAUTH_CLIENT_SECRET` on the server.
- Scope requested: `read:user` only. Contribution *counts* come from GraphQL `contributionsCollection`; no repository contents are read.

Flow: `start` (CSRF `state` + PKCE verifier sealed into a 10-minute httpOnly cookie bound to your user id) → GitHub consent → `callback` (verifies state, exchanges code, stores the token **AES-256-GCM encrypted** via the service role) → `sync` (server decrypts, queries GraphQL for the last 5 years, returns derived data to your browser, which stores it in IndexedDB) → `disconnect` (revokes the grant at GitHub, deletes the row).
Tokens are never selectable by client roles (see `docs/SUPABASE.md`). Not verified against live GitHub yet; the crypto/state/conversion logic is unit tested.
Note: PKCE support on GitHub OAuth Apps is recent; if your app ignores `code_challenge`, the flow still works because `state` and the client secret protect it.

## 4. Spotify and Discord: why there is no connect button
- **Spotify**: the Web API doesn't return full listening history (only a short recent-plays window and top-item summaries), and access is restricted by Spotify's developer terms. The Extended streaming history export is far better. Lore therefore offers import only.
- **Discord**: OAuth scopes (`identify`, `guilds`) don't expose message history. Lore will never use user tokens, self-bots, session cookies or undocumented endpoints. Import the official data package.
`src/lib/providers/registry.ts` records this per provider (permissions, coverage, limits, token handling) and is tested.

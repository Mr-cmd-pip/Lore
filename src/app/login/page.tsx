"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useAuth } from "@/lib/cloud/auth";
import { useStore } from "@/lib/store";
import { Logo } from "@/components/ui";

export default function Page() {
  return <Suspense fallback={null}><Login /></Suspense>;
}

function Login() {
  const { configured, available, user, signInEmail, signInOAuth } = useAuth();
  const { mode, setMode } = useStore();
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const failed = useSearchParams().get("error");

  const go = async (p: Promise<string | null>) => { const e = await p; setMsg(e ?? ""); return e; };
  const enableAccount = async () => { if (mode !== "account") await setMode("account"); };

  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-6 py-12">
      <Link href="/" className="flex items-center gap-2 text-lg font-extrabold"><Logo className="size-6" />Lore</Link>
      <h1 className="text-4xl font-bold tracking-tight">Sign in to Lore</h1>
      <p className="text-muted">An account is optional. It only syncs the recaps <b className="text-fg">you choose</b> across devices. Everything works without one, and your raw data never leaves your device.</p>

      {failed && <p role="alert" className="rounded-lg border border-danger/50 bg-danger/10 p-3 text-sm text-danger">That sign-in link didn&apos;t work or has expired. Please try again.</p>}

      {!configured ? (
        <p className="rounded-lg bg-raise p-4 text-sm">Accounts aren&apos;t enabled on this deployment (no Supabase project is configured). You can keep using Lore as a guest.</p>
      ) : mode === "private" ? (
        <div className="rounded-lg bg-raise p-4 text-sm"><p>Private mode is on, so Lore makes no cloud connections, including sign-in.</p>
          <button className="btn mt-3" onClick={() => setMode("account")}>Turn off Private mode</button></div>
      ) : user ? (
        <p className="rounded-lg bg-raise p-4 text-sm">Signed in as <b>{user.email}</b>. <Link href="/settings" className="underline">Manage sync in Settings</Link>.</p>
      ) : (
        <div className="grid gap-3">
          <button className="btn h-11" disabled={!available} onClick={async () => { await enableAccount(); await go(signInOAuth("google")); }}>Continue with Google</button>
          <button className="btn h-11" disabled={!available} onClick={async () => { await enableAccount(); await go(signInOAuth("github")); }}>Continue with GitHub</button>
          <p className="-mt-1 text-xs text-muted">GitHub sign-in only proves who you are. It doesn&apos;t give Lore access to your repositories or activity.</p>
          <form className="mt-2 grid gap-2" onSubmit={async (e) => { e.preventDefault(); await enableAccount(); const err = await signInEmail(email.trim()); setMsg(err ?? "Check your inbox for a sign-in link."); }}>
            <label className="label" htmlFor="em">Or get a magic link by email</label>
            <input id="em" type="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
            <button className="btn btn-primary h-11" disabled={!available}>Email me a link</button>
          </form>
          {msg && <p role="status" className="text-sm">{msg}</p>}
        </div>
      )}
      <Link href="/dashboard" className="text-sm text-muted underline">Continue as guest</Link>
    </main>
  );
}

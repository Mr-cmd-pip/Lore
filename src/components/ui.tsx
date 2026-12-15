"use client";
import { useEffect, useState } from "react";

const P: Record<string, string> = {
  home: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  upload: "M12 16V4m0 0l-4 4m4-4l4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
  spark: "M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.7 2h-4l-.3 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7.400 7.400 0 0 0 0 2.400l-2 1.500 2 3.400 2.300-.9a7 7 0 0 0 2 1.200l.3 2.600h4l.3-2.600a7 7 0 0 0 2-1.200l2.300.9 2-3.400-2-1.500c.1-.4.1-.8.1-1.200z",
  sun: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v3M12 20v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M1 12h3M20 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1",
  play: "M7 4l13 8-13 8z",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
};
export function Icon({ name, className = "size-5" }: { name: keyof typeof P; className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={P[name]} /></svg>;
}

export function Logo({ className = "size-7" }: { className?: string }) {
  return <svg viewBox="0 0 24 14" className={className} fill="currentColor" aria-label="Lore"><path d="M12 0v14L0 7zM24 0v14L12 7z" /></svg>;
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [t, setT] = useState("dark");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the theme the inline script set, only available after hydration
  useEffect(() => setT(document.documentElement.dataset.theme ?? "dark"), []);
  const flip = () => {
    const n = t === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = n;
    try { localStorage.setItem("rw-theme", n); } catch {}
    setT(n);
  };
  return (
    <button onClick={flip} className={`btn ${className}`} aria-label={`Switch to ${t === "dark" ? "light" : "dark"} theme`}>
      <Icon name="sun" className="size-4" />{t === "dark" ? "Light" : "Dark"} theme
    </button>
  );
}

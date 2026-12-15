import type { Metadata, Viewport } from "next";
import { Fraunces, Inter_Tight, JetBrains_Mono } from "next/font/google";
import { AuthProvider } from "@/lib/cloud/auth";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

const grotesk = Inter_Tight({ variable: "--font-grotesk", subsets: ["latin"], weight: ["400", "500", "600", "700", "800", "900"] });
const editorial = Fraunces({ variable: "--font-editorial", subsets: ["latin"], weight: ["400", "700", "900"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Lore: Your year, as lore.", template: "%s · Lore" },
  description: "Turn the data you already own into a recap worth sharing. Parsed in your browser; raw data never leaves your device.",
  openGraph: { title: "Lore: Your year, as lore.", description: "Every moment adds to your story.", type: "website", siteName: "Lore" },
  twitter: { card: "summary_large_image", title: "Lore: Your year, as lore.", description: "Every moment adds to your story." },
};
export const viewport: Viewport = { themeColor: "#0c0c0d" };

const themeScript = `try{var t=localStorage.getItem('rw-theme')||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className={`${grotesk.variable} ${editorial.variable} ${mono.variable}`}>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="min-h-dvh"><StoreProvider><AuthProvider>{children}</AuthProvider></StoreProvider></body>
    </html>
  );
}

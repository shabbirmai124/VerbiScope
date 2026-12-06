import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "VerbiScope — Multilingual AI quality", description: "Test every language before you ship." };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

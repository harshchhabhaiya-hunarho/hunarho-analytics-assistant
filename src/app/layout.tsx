import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import { ThemeSync } from "@/components/ThemeSync";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Hunarho Analytics Assistant",
  description: "Voice-Controlled Website Analytics Assistant powered by GA4",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <body className="min-h-screen antialiased">
        <Script src="/theme-init.js" strategy="beforeInteractive" />
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}

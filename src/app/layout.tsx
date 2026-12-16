import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-inter",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef1fc" },
    { media: "(prefers-color-scheme: dark)", color: "#12131a" },
  ],
};

export const metadata: Metadata = {
  title: "Hunarho Analytics Assistant",
  description: "Voice-Controlled Website Analytics Assistant powered by GA4",
  applicationName: "Hunarho Analytics AI",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Hunarho Analytics AI",
  },
  icons: {
    icon: "/favicon.ico",
    apple: "/hunarho_small_logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

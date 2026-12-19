import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SHAHCART — Multi-Tenant AI Fashion Commerce SaaS",
  description:
    "Launch isolated fashion storefronts, curate catalogs, manage role-based teams, and prepare for conversational AI styling in one platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased overflow-x-hidden">{children}</body>
    </html>
  );
}

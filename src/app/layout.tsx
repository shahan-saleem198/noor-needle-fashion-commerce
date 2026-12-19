import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SHAHCART | Multi-Tenant AI Fashion Commerce SaaS",
  description:
    "Manage fashion brand workspaces, team roles, and access in one place.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
  }>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Employee Task Management System",
  description:
    "Role-based Employee Task Management System with Admin and Employee portals.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

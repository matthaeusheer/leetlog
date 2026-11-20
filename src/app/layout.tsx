import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LeetLog",
  description: "Problems, templates and patterns for DSA interview prep, linked and searchable.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

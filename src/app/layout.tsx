import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import { themeScript } from "@/components/shell/theme";
import { WebVitals } from "@/components/shell/web-vitals";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

/** Absolute base for Open Graph URLs: this deployment's origin, production as fallback. */
function siteUrl(): URL {
  if (process.env.NEXT_PUBLIC_SITE_URL) return new URL(process.env.NEXT_PUBLIC_SITE_URL);
  if (process.env.VERCEL_URL) return new URL(`https://${process.env.VERCEL_URL}`);
  return new URL("https://leetlog.io");
}

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "LeetLog", template: "%s · LeetLog" },
  description: "Problems, templates and patterns for DSA interview prep, linked and searchable.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      // Dark by default; the inline script switches before paint if the viewer chose otherwise.
      className={`dark ${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static theme bootstrap */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <WebVitals />
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
      </body>
    </html>
  );
}

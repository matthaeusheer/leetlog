import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import { EnvBadge } from "@/components/shell/env-badge";
import { themeScript } from "@/components/shell/theme";
import { WebVitals } from "@/components/shell/web-vitals";
import { TooltipProvider } from "@/components/ui/tooltip";
import { clearUnsavedScript } from "@/features/tracker/pending-rows";
import { ENV_BADGE_HEIGHT, isTestEnvironment } from "@/lib/environment";
import { siteUrl } from "@/lib/seo/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  twitter: { card: "summary_large_image" },
  title: { default: "LeetLog", template: "%s · LeetLog" },
  description: "Problems, templates and patterns for DSA interview prep, linked and searchable.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const test = isTestEnvironment();
  return (
    <html
      lang="en"
      // Dark by default; the inline script switches before paint if the viewer chose otherwise.
      className={`dark ${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
      style={test ? ({ "--env-badge-h": ENV_BADGE_HEIGHT } as React.CSSProperties) : undefined}
    >
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static theme bootstrap */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static, clears the tab's unsaved copies after sign-out */}
        <script dangerouslySetInnerHTML={{ __html: clearUnsavedScript }} />
      </head>
      <body>
        {test ? <EnvBadge /> : null}
        <WebVitals />
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
      </body>
    </html>
  );
}

import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { EnvRibbon } from "@/components/shell/env-ribbon";
import { themeScript } from "@/components/shell/theme";
import { WebVitals } from "@/components/shell/web-vitals";
import { TooltipProvider } from "@/components/ui/tooltip";
import { clearUnsavedScript } from "@/features/tracker/pending-rows";
import { isTestEnvironment } from "@/lib/environment";
import { rootMetadata, rootViewport } from "./_brand/root-metadata";
import "./globals.css";

// Static: VERCEL_ENV is set at build time, so each environment's build carries its own app name.
export const metadata = rootMetadata();
export const viewport = rootViewport;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const test = isTestEnvironment();
  return (
    <html
      lang="en"
      // Dark by default; the inline script switches before paint if the viewer chose otherwise.
      className={`dark ${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
      data-test-env={test ? "" : undefined}
    >
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static theme bootstrap */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static, clears the tab's unsaved copies after sign-out */}
        <script dangerouslySetInnerHTML={{ __html: clearUnsavedScript }} />
      </head>
      <body>
        {test ? <EnvRibbon /> : null}
        <WebVitals />
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
      </body>
    </html>
  );
}

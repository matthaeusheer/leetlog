import { LandingShell } from "@/features/landing/landing-shell";

/** Public marketing pages share the landing nav and footer, always dark. */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return <LandingShell>{children}</LandingShell>;
}

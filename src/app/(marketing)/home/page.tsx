import type { Metadata } from "next";
import { AgentChat } from "@/features/landing/agent-chat";
import { ExtensionSection } from "@/features/landing/extension-section";
import { Faq } from "@/features/landing/faq";
import { Hero } from "@/features/landing/hero";
import { PLANS } from "@/features/landing/plans";
import { Pricing } from "@/features/landing/pricing";
import { Showcase } from "@/features/landing/showcase";
import { Testimonials } from "@/features/landing/testimonials";
import { jsonLdString, softwareApplicationJsonLd } from "@/lib/seo/json-ld";
import { siteUrl } from "@/lib/seo/site";
import { sessionUserId } from "@/lib/supabase/server";

const title = "LeetLog: The right way to LeetCode";
const description =
  "The right way to LeetCode. Explore patterns, build templates, connect it all, and become a LeetCode mastermind.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/home" },
  openGraph: { title, description, url: "/home", siteName: "LeetLog", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export default async function HomePage() {
  // The "Set up instructions" links go through Log in when signed out.
  const signedIn = (await sessionUserId()) !== null;
  const jsonLd = softwareApplicationJsonLd({
    url: new URL("/home", siteUrl()).href,
    description,
    plans: PLANS,
  });
  return (
    <>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: escaped JSON-LD built from static data
        dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }}
      />
      <Hero />
      <Showcase />
      <AgentChat signedIn={signedIn} />
      <ExtensionSection signedIn={signedIn} />
      <Pricing />
      <Faq />
      <Testimonials />
    </>
  );
}

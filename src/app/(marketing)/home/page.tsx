import type { Metadata } from "next";
import { Demo } from "@/features/landing/demo";
import { Hero } from "@/features/landing/hero";
import { Pricing } from "@/features/landing/pricing";
import { Testimonials } from "@/features/landing/testimonials";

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

export default function HomePage() {
  return (
    <>
      <Hero />
      <Demo />
      <Pricing />
      <Testimonials />
    </>
  );
}

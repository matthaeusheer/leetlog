import type { Plan } from "@/features/landing/plans";

/** schema.org `SoftwareApplication` for the landing page. Only facts the page itself shows. */
export function softwareApplicationJsonLd({
  url,
  description,
  plans,
}: {
  url: string;
  description: string;
  plans: readonly Pick<Plan, "name" | "price">[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "LeetLog",
    url,
    description,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    offers: plans.map((plan) => ({
      "@type": "Offer",
      name: plan.name,
      price: plan.price.replace(/[^0-9.]/g, ""),
      priceCurrency: "USD",
    })),
  };
}

/** Serialises for an inline `<script>`; `<` is escaped so data can never close the tag. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

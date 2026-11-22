import type { Plan } from "@/features/landing/plans";

/** schema.org `SoftwareApplication` for the landing page. Only facts the page itself shows. */
export function softwareApplicationJsonLd({
  url,
  description,
  plans,
}: {
  url: string;
  description: string;
  plans: readonly Pick<Plan, "name" | "price" | "cadence">[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "LeetLog",
    url,
    description,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    offers: plans.map((plan) => {
      const price = plan.price.replace(/[^0-9.]/g, "");
      return {
        "@type": "Offer",
        name: plan.name,
        price,
        priceCurrency: "USD",
        // A monthly Plan is a recurring price, not a one-off one.
        ...(plan.cadence === "/month" && {
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price,
            priceCurrency: "USD",
            unitCode: "MON",
          },
        }),
      };
    }),
  };
}

/** Serialises for an inline `<script>`; `<` is escaped so data can never close the tag. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

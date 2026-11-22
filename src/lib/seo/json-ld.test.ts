import { describe, expect, it } from "vitest";
import { PLANS } from "@/features/landing/plans";
import { jsonLdString, softwareApplicationJsonLd } from "./json-ld";

describe("softwareApplicationJsonLd", () => {
  it("derives one USD offer per Plan from the pricing data", () => {
    const ld = softwareApplicationJsonLd({
      url: "https://leetlog.io/home",
      description: "d",
      plans: PLANS,
    });
    expect(ld["@type"]).toBe("SoftwareApplication");
    expect(ld.offers.map((o) => [o.name, o.price, o.priceCurrency])).toEqual([
      ["Free", "0", "USD"],
      ["Pro", "5", "USD"],
      ["Lifetime", "100", "USD"],
    ]);
  });
});

describe("jsonLdString", () => {
  it("cannot close the surrounding script tag", () => {
    expect(jsonLdString({ a: "</script><b>" })).not.toContain("<");
  });
});

# Testimonials launch guard: grill

No human was available, so the skeptic and the product owner/architect are both played by the agent.

**Q1. Where does the "is this real?" flag live?** On each entry (`verified: boolean`) or one file-level export? Decision: per entry. Real quotes arrive one at a time, and a half-verified list must show only the verified ones.

**Q2. What does the section do when nothing is verified?** Decision: render nothing (no heading, no empty wall, no `id="testimonials"` anchor). The page ends at Pricing, which is a complete landing.

**Q3. What about development and preview?** Developers need to see the wall to work on it. Decision: unverified entries show only when `NODE_ENV === "development"`. `next build` and `next start` (so Vercel preview and production) are `production`, `vitest` is `test`; both hide them. Fail closed: anything that is not exactly `development` hides.

**Q4. Can the flag be overridden by an env var?** Decision: no. An escape hatch is how fakes ship. Making an entry real means editing the data file in a reviewed PR.

**Q5. Where is the rule implemented?** Decision: a pure function `visibleTestimonials(all, env)` in the data module, tested directly. The component only calls it and returns `null` on an empty result. No mocks.

**Q6. What does the "CI check" look like without a new script?** Decision: a vitest test (CI already runs `pnpm test`) asserting (a) in `production` no unverified entry is ever visible, (b) the committed data: every entry that is not `verified` is covered by the guard, and (c) the `PLACEHOLDERS` header marker and the `verified` flags agree (see Q7).

**Q7. PR #34's preflight greps `testimonials-data.ts` for `PLACEHOLDERS` and fails while it is present.** Decision: keep that marker in the header exactly while any entry is unverified, and require its removal once all are verified. A test enforces that both directions, so the two checks cannot disagree. Preflight keeps failing until real quotes replace the invented ones, which is wanted: the guard makes the page safe, the preflight reminds the user that the wall is still empty.

**Q8. Does anything link to `#testimonials`?** Checked: nav has only `/home`; no anchors in pricing or footer. Nothing to update.

**Q9. Does hiding the section break layout?** Sections are siblings with their own `py-16`; Pricing then footer. Verify with a screenshot.

**Q10. A real quote with a typo'd or missing handle?** Out of scope; the type already requires name, handle, quote. A `verified: true` entry with an empty field is caught by a test on non-empty fields.

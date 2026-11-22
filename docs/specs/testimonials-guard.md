# Testimonials launch guard (P-05)

## Problem
The landing wall of testimonials is invented. LAUNCH.md marks shipping it as a blocker. Today nothing stops it reaching production.

## Behaviour
- `Testimonial` gets `verified: boolean`. All twelve current entries are `verified: false`.
- `visibleTestimonials(all, env)` returns the entries that may be shown: verified ones always; unverified ones only when `env === "development"`.
- `<Testimonials />` renders `null` when nothing is visible, so the whole section (heading, anchor, spacing) disappears and the page ends at Pricing.
- The `PLACEHOLDERS` header comment stays in `testimonials-data.ts` exactly while any entry is unverified (compatible with the preflight text check in PR #34).
- No env override.

## Tests (vitest, no mocks)
1. `visibleTestimonials` in production/test/undefined env hides unverified, shows verified; in development shows all.
2. Committed data: in production, every visible entry is verified; all entries have non-empty name, handle and quote; handles unique.
3. The `PLACEHOLDERS` marker is present iff some entry is unverified.

## Out of scope
Real quotes (user), preflight changes (PR #34), LAUNCH.md ticks (P-14).

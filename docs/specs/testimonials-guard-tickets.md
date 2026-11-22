# Testimonials launch guard: tickets

1. **Gate the data (test first).** `verified` flag, `visibleTestimonials`, tests for the rule and the committed data including the `PLACEHOLDERS` marker agreement.
2. **Hide the section when empty.** `Testimonials` uses `visibleTestimonials(testimonials, process.env.NODE_ENV)` and renders `null` when empty; the wall columns use the visible list. Screenshot check in production mode.
3. **Docs.** Note the guard in `docs/design.md` (testimonials) and the data file header: how to add a real quote.

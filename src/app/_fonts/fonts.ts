import localFont from "next/font/local";

/**
 * Geist, Latin first: each family is a small subset (`pnpm fonts:subset`) followed by the
 * `geist` package's full font, which the browser fetches only for characters outside the
 * subset. Only the sans subset is preloaded; mono appears only inside the app.
 * The font stacks in tokens.css chain subset → full → system. The fallbacks (sans: Arial
 * sized to Geist's metrics; mono: the `geist` package's list) sit on the full faces: next/font
 * appends them to a face's own variable, and on a subset they would catch every character
 * before the full face is tried.
 *
 * The ranges are copies of ranges.ts (next/font only takes literals); fonts.test.ts keeps
 * them equal.
 */
export const geistSans = localFont({
  src: "./geist-sans-latin.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2190-23FF, U+FEFF, U+FFFD",
    },
  ],
});

export const geistMono = localFont({
  src: "./geist-mono-latin.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2190-23FF, U+FEFF, U+FFFD",
    },
  ],
});

export const geistSansFull = localFont({
  src: "../../../node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2",
  variable: "--font-geist-sans-full",
  weight: "100 900",
  preload: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-036F, U+039B, U+03A9, U+03BB-03BC, U+03C0, U+0400-04FF, U+0E3F, U+1E00-1EFF, U+2070-218F, U+2400-25FF, U+2639-263A, U+2776-277E, U+3003, U+301C, U+A78B-A78C, U+F8FF, U+FB01-FB02",
    },
  ],
});

export const geistMonoFull = localFont({
  src: "../../../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2",
  variable: "--font-geist-mono-full",
  weight: "100 900",
  preload: false,
  adjustFontFallback: false,
  fallback: [
    "ui-monospace",
    "SFMono-Regular",
    "Roboto Mono",
    "Menlo",
    "Monaco",
    "Liberation Mono",
    "DejaVu Sans Mono",
    "Courier New",
    "monospace",
  ],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-036F, U+039B, U+03A9, U+03BB-03BC, U+03C0, U+0400-04FF, U+0E3F, U+1E00-1EFF, U+2070-218F, U+2400-25FF, U+2639-263A, U+2776-277E, U+3003, U+301C, U+A78B-A78C, U+F8FF, U+FB01-FB02",
    },
  ],
});

export const fontVariables = [geistSans, geistMono, geistSansFull, geistMonoFull]
  .map((font) => font.variable)
  .join(" ");

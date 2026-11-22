import { renderOgCard } from "../../_brand/og-card";

// /home sets its own `openGraph` metadata, which replaces the root image, so it carries its own.
export const alt = "LeetLog: The right way to LeetCode";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function HomeOpengraphImage() {
  return renderOgCard();
}

import Image from "next/image";
import type * as React from "react";
import { LandingContainer } from "./landing-container";

/**
 * What the browser frame shows. Swapping the screenshot for a recording only
 * changes `DEMO_MEDIA`; the frame and layout stay the same as long as the
 * width and height (the aspect ratio) match.
 */
type ShotMedia =
  | { kind: "image"; src: string; alt: string; width: number; height: number }
  | {
      kind: "video";
      src: string;
      /** Shown until the first frame has loaded. */
      poster?: string;
      label: string;
      width: number;
      height: number;
    };

const SHOT_MEDIA: ShotMedia = {
  kind: "image",
  src: "/landing/dashboard-dark.png",
  alt: "The LeetLog dashboard in dark mode",
  // A 1390×868 viewport captured at 2x, so it stays sharp on high-density screens.
  width: 2780,
  height: 1736,
};

/** The frame's width at full landing width: 75rem column minus 2 × 2rem gutter. */
const MEDIA_SIZES = "(min-width: 75rem) 71rem, 100vw";

function ShotMediaView({ media }: { media: ShotMedia }) {
  if (media.kind === "video") {
    return (
      <video
        src={media.src}
        poster={media.poster}
        width={media.width}
        height={media.height}
        aria-label={media.label}
        autoPlay
        muted
        loop
        playsInline
        className="block h-auto w-full"
      />
    );
  }
  return (
    <Image
      src={media.src}
      alt={media.alt}
      width={media.width}
      height={media.height}
      sizes={MEDIA_SIZES}
      quality={90}
      // The LCP element on wide screens; lazy loading would delay it.
      loading="eager"
      className="block h-auto w-full"
    />
  );
}

/** A minimal browser window: hairline border, three neutral dots, an address pill. */
function BrowserFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-card border border-gray-6 bg-gray-2">
      <div className="grid h-8 grid-cols-3 items-center border-b border-gray-6 px-3">
        <div className="flex gap-2" aria-hidden="true">
          <span className="size-3 rounded-full bg-gray-6" />
          <span className="size-3 rounded-full bg-gray-6" />
          <span className="size-3 rounded-full bg-gray-6" />
        </div>
        <div
          className="justify-self-center rounded-full bg-gray-3 px-3 text-12 text-gray-10"
          aria-hidden="true"
        >
          leetlog.io
        </div>
      </div>
      {children}
    </div>
  );
}

/** Static screenshot of the app right below the hero; "See it in action" scrolls here. */
export function ProductShot() {
  return (
    <section id="product-shot" aria-label="Product screenshot" className="py-16">
      <LandingContainer>
        <BrowserFrame>
          <ShotMediaView media={SHOT_MEDIA} />
        </BrowserFrame>
      </LandingContainer>
    </section>
  );
}

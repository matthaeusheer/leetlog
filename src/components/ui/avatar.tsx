"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { generatedAvatar } from "@/lib/settings/avatar-image";

/**
 * A profile picture: the given image, else a generated gradient with the
 * Display Name's initial (also when the image fails to load). A plain <img>
 * without a referrer: Google's avatar host can refuse referred requests, and
 * a small avatar gains nothing from next/image.
 */
export function Avatar({
  seed,
  name,
  src,
  className,
}: {
  /** Stable per user (the user id): picks the generated colours so a rename does not change them. */
  seed: string;
  name: string;
  src?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (src && !failed)
    return (
      // biome-ignore lint/performance/noImgElement: see the comment above
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={cn("shrink-0 rounded-full bg-line object-cover", className)}
      />
    );
  const { from, to, initial } = generatedAvatar(seed, name);
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 select-none items-center justify-center rounded-full font-medium text-fg-inverse",
        className,
      )}
      style={{
        backgroundImage: `linear-gradient(135deg, hsl(${from} 60% 45%), hsl(${to} 60% 35%))`,
      }}
    >
      {initial}
    </span>
  );
}

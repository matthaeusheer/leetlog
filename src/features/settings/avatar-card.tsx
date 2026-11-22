"use client";

import { useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CardBody, CardFooter } from "@/components/ui/card";
import { MAX_AVATAR_SOURCE_BYTES } from "@/lib/settings/avatar-image";
import { removeAvatar, uploadAvatar } from "./actions";

const SIZE = 256;

/** Crops the picture to a centred square and shrinks it: WebP, else JPEG. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no canvas");
  context.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  const toBlob = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  const webp = await toBlob("image/webp");
  if (webp?.type === "image/webp") return webp;
  const jpeg = await toBlob("image/jpeg");
  if (!jpeg) throw new Error("no encoder");
  return jpeg;
}

export function AvatarCard({
  seed,
  name,
  src,
  providerSrc,
}: {
  name: string;
  /** Stable per user (the user id): keeps the generated colours when the Display Name changes. */
  seed: string;
  /** The uploaded picture's URL, if any. */
  src?: string;
  /** The sign-in provider's picture, shown until the user uploads their own. */
  providerSrc?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | undefined>();
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const uploaded = removed ? undefined : (preview ?? src);

  const pick = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > MAX_AVATAR_SOURCE_BYTES)
      return setError("That image is larger than 5 MB. Choose a smaller one.");
    start(async () => {
      try {
        const blob = await shrink(file);
        const form = new FormData();
        form.set("avatar", blob, "avatar");
        const result = await uploadAvatar(form);
        if (!result.ok) return setError(result.error);
        setPreview(URL.createObjectURL(blob));
        setRemoved(false);
      } catch {
        setError("Could not read that image. Try a JPEG, PNG or WebP.");
      }
    });
  };

  return (
    <>
      <CardBody
        title="Avatar"
        description="Click the picture to upload your own. It is cropped to a square."
      >
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={pending}
          aria-label="Upload a new avatar"
          className="size-avatar-lg cursor-pointer self-start rounded-full outline-offset-2 transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
        >
          <Avatar
            key={uploaded ?? providerSrc ?? "generated"}
            seed={seed}
            name={name}
            src={uploaded ?? providerSrc}
            className="size-avatar-lg text-24"
          />
        </button>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-label="Avatar image file"
          onChange={(event) => {
            pick(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </CardBody>
      <CardFooter>
        {error ? (
          <p role="alert" className="text-danger">
            {error}
          </p>
        ) : (
          <p>JPEG, PNG or WebP, up to 5 MB. Without one, you get a generated avatar.</p>
        )}
        {uploaded ? (
          <Button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const result = await removeAvatar();
                if (!result.ok) return setError(result.error);
                setRemoved(true);
                setPreview(undefined);
              })
            }
          >
            Remove
          </Button>
        ) : null}
      </CardFooter>
    </>
  );
}

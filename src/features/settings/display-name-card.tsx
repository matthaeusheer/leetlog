"use client";

import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { CardBody, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  checkDisplayName,
  DISPLAY_NAME_MAX,
  displayNameChanged,
} from "@/lib/settings/display-name";
import { updateDisplayName } from "./actions";

export function DisplayNameCard({ displayName }: { displayName: string }) {
  const id = useId();
  const [saved, setSaved] = useState(displayName);
  const [value, setValue] = useState(displayName);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = displayNameChanged(value, saved);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const checked = checkDisplayName(value);
    if (!checked.ok) return setError(checked.error);
    setError(null);
    start(async () => {
      const result = await updateDisplayName(checked.value).catch(() => ({
        ok: false as const,
        error: "Could not save. Check your connection and try again.",
      }));
      if (!result.ok) return setError(result.error);
      setSaved(result.data.displayName);
      setValue(result.data.displayName);
    });
  };

  return (
    <form onSubmit={submit}>
      <CardBody title="Display Name" description="How you appear in the menu.">
        <label htmlFor={id} className="sr-only">
          Display Name
        </label>
        <Input
          id={id}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          maxLength={DISPLAY_NAME_MAX + 10}
          autoComplete="name"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-10 max-w-col-lg text-15"
        />
      </CardBody>
      <CardFooter>
        {error ? (
          <p id={`${id}-error`} role="alert" className="text-danger">
            {error}
          </p>
        ) : (
          <output>Up to {DISPLAY_NAME_MAX} characters.</output>
        )}
        <Button type="submit" variant="primary" disabled={!dirty || pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </CardFooter>
    </form>
  );
}

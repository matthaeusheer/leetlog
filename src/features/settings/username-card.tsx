"use client";

import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { CardBody, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { checkUsername, USERNAME_MAX } from "@/lib/settings/username";
import { updateUsername } from "./actions";

export function UsernameCard({ username }: { username: string }) {
  const id = useId();
  const [saved, setSaved] = useState(username);
  const [value, setValue] = useState(username);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const dirty = value.trim().toLowerCase() !== saved;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const checked = checkUsername(value);
    if (!checked.ok) return setError(checked.error);
    setError(null);
    start(async () => {
      const result = await updateUsername(checked.value);
      if (!result.ok) return setError(result.error);
      setSaved(result.data.username);
      setValue(result.data.username);
      setDone(true);
    });
  };

  return (
    <form onSubmit={submit}>
      <CardBody
        title="Username"
        description="How you appear in the menu. Letters, numbers, - and _."
      >
        <label htmlFor={id} className="sr-only">
          Username
        </label>
        <Input
          id={id}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setDone(false);
            setError(null);
          }}
          maxLength={USERNAME_MAX + 10}
          autoComplete="username"
          spellCheck={false}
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
          <output>{done ? "Saved." : "Between 2 and 30 characters. Uppercase is fine."}</output>
        )}
        <Button type="submit" variant="primary" disabled={!dirty || pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </CardFooter>
    </form>
  );
}

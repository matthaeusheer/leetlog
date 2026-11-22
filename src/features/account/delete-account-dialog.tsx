"use client";

import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { deleteAccount } from "./actions";
import { confirmationMatches } from "./delete-account";

export function DeleteAccountDialog({ email }: { email: string }) {
  const fieldId = useId();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const confirmed = email !== "" && confirmationMatches(typed, email);

  const submit = () =>
    start(async () => {
      setError(null);
      // On success the action redirects away, so only a failure returns.
      const result = await deleteAccount(typed);
      setError(result.error);
    });

  return (
    <Dialog
      onOpenChange={() => {
        setTyped("");
        setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="danger">Delete account</Button>
      </DialogTrigger>
      <DialogContent title="Delete your account?">
        <form
          className="flex flex-col gap-3 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (confirmed && !pending) submit();
          }}
        >
          <p className="text-13 text-gray-11">
            This permanently deletes your account and all your Problems, Attempts, Templates,
            Patterns and links. It cannot be undone. An active Pro subscription is cancelled
            immediately and the remaining time is not refunded.
          </p>
          <div className="flex flex-col gap-1">
            <Label htmlFor={fieldId}>
              Type <span className="font-mono text-gray-12">{email}</span> to confirm
            </Label>
            <Input
              id={fieldId}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          {error ? (
            <p role="alert" className="text-13 text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2 pt-1">
            <DialogClose asChild>
              <Button variant="ghost" disabled={pending}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              className="bg-danger text-gray-1 hover:bg-danger/90"
              disabled={!confirmed || pending}
            >
              {pending ? "Deleting…" : "Delete my account"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

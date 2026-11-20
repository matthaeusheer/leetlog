"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/components/ui/toast";
import { createPattern } from "@/features/patterns/actions";
import { createTemplate } from "@/features/templates/actions";

export function NewEntryButton({ kind }: { kind: "template" | "pattern" }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { notify } = useToast();

  const submit = () =>
    startTransition(async () => {
      if (!name.trim()) return;
      if (kind === "template") {
        const result = await createTemplate(name);
        if (!result.ok) return notify(result.error, "danger");
        router.push(`/templates/${result.data.slug}?edit=1`);
      } else {
        const result = await createPattern(name);
        if (!result.ok) return notify(result.error, "danger");
        router.push(`/patterns/${result.data.id}?edit=1`);
      }
      setOpen(false);
      setName("");
    });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="primary">
          <Plus strokeWidth={1.5} />
          New {kind}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-popover p-3">
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Input
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={kind === "template" ? "Template name" : "Pattern title"}
            aria-label={kind === "template" ? "Template name" : "Pattern title"}
          />
          <Button type="submit" size="sm" variant="primary" disabled={pending || !name.trim()}>
            Create
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}

"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { createPattern } from "@/features/patterns/actions";
import { createTemplate } from "@/features/templates/actions";

/** Creates an untitled entry and opens it in edit mode. */
export function NewEntryButton({ kind }: { kind: "template" | "pattern" }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { notify } = useToast();

  return (
    <Button
      variant="primary"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          if (kind === "template") {
            const result = await createTemplate();
            if (!result.ok) return notify(result.error, "danger");
            router.push(`/templates/${result.data.slug}?edit=1`);
          } else {
            const result = await createPattern();
            if (!result.ok) return notify(result.error, "danger");
            router.push(`/patterns/${result.data.id}?edit=1`);
          }
        })
      }
    >
      <Plus strokeWidth={1.5} />
      New {kind}
    </Button>
  );
}

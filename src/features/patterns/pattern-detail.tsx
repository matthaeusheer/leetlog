"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Input, Label } from "@/components/ui/input";
import { Markdown } from "@/components/ui/markdown";
import { useToast } from "@/components/ui/toast";
import { MarkdownField } from "@/features/templates/template-detail";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import type { Pattern } from "@/lib/types";
import { deletePattern, type PatternFields, savePattern } from "./actions";

export function PatternDetail({
  pattern,
  initialEditing,
  linksPanel,
}: {
  pattern: Pattern;
  initialEditing: boolean;
  linksPanel: React.ReactNode;
}) {
  const demo = useDemo();
  const [editing, setEditing] = useState(initialEditing && !demo);
  const [fields, setFields] = useState<PatternFields>(pattern);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { notify } = useToast();
  const confirm = useConfirm();
  const set = (key: keyof PatternFields, value: string) =>
    setFields((current) => ({ ...current, [key]: value }));

  if (editing) {
    const save = () =>
      startTransition(async () => {
        const result = await savePattern(pattern.id, fields);
        if (!result.ok) return setError(result.error);
        setEditing(false);
        router.replace(`/patterns/${pattern.id}`);
        router.refresh();
      });
    return (
      <form
        className="flex flex-col gap-6 pt-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-2 border-gray-6 border-b bg-gray-1 px-4 py-3">
          <h1 className="font-semibold text-16">Editing pattern</h1>
          <div className="flex items-center gap-2">
            {error ? <span className="text-13 text-danger">{error}</span> : null}
            <Button variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="pattern-title">Title</Label>
            <Input
              id="pattern-title"
              autoFocus={pattern.title.startsWith("Untitled pattern")}
              onFocus={(event) => event.target.select()}
              value={fields.title}
              onChange={(event) => set("title", event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="pattern-section">Section</Label>
            <Input
              id="pattern-section"
              value={fields.section ?? ""}
              placeholder="e.g. Recursion design"
              onChange={(event) => set("section", event.target.value)}
            />
          </div>
        </div>
        <MarkdownField
          label="Rule"
          rows={2}
          value={fields.rule}
          onChange={(value) => set("rule", value)}
        />
        <MarkdownField label="Why" value={fields.why} onChange={(value) => set("why", value)} />
        <MarkdownField
          label="Example"
          value={fields.example}
          onChange={(value) => set("example", value)}
        />
        <MarkdownField label="Trap" value={fields.trap} onChange={(value) => set("trap", value)} />
      </form>
    );
  }

  return (
    <article className="flex flex-col gap-6 pt-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          {pattern.section ? (
            <span className="font-medium text-12 text-gray-11">{pattern.section}</span>
          ) : null}
          <h1 className="font-semibold text-24 tracking-tight">{pattern.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            disabled={demo}
            title={demo ? DEMO_DISABLED_HINT : undefined}
            onClick={() => setEditing(true)}
          >
            <Pencil strokeWidth={1.5} />
            Edit
          </Button>
          {demo ? null : (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete pattern"
              onClick={async () => {
                if (!(await confirm({ title: `Delete “${pattern.title}”?` }))) return;
                const result = await deletePattern(pattern.id);
                if (!result.ok) return notify(result.error, "danger");
                router.push("/patterns");
              }}
            >
              <Trash2 strokeWidth={1.5} />
            </Button>
          )}
        </div>
      </header>
      <section className="rounded-card border border-gray-6 bg-gray-2 p-4">
        <h2 className="pb-1 font-medium text-12 text-gray-11">Rule</h2>
        <Markdown>{pattern.rule}</Markdown>
      </section>
      {(
        [
          ["Why", pattern.why],
          ["Example", pattern.example],
          ["Trap", pattern.trap],
        ] as const
      ).map(([label, body]) =>
        body ? (
          <section key={label} className="flex flex-col gap-2">
            <h2 className="font-semibold text-16">{label}</h2>
            <Markdown>{body}</Markdown>
          </section>
        ) : null,
      )}
      {linksPanel}
    </article>
  );
}

"use client";

import { FileDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { importMarkdown } from "./actions";

const PLACEHOLDER = {
  templates: `# Tree BFS (level-order)

## Topic
Trees

## Signals
- "level", "right side view"

## Template

### Example 1: Level by level
\`\`\`python
queue = deque([root])
\`\`\`

## Time complexity
O(n)

## Problems
Binary Tree Level Order Traversal (102)`,
  patterns: `## Python

### Mutable default arguments
- **Topics:** Python
- **Rule:** Never write \`def f(x, memo={})\`.
- **Why:** Defaults are evaluated once.
- **Links:** Memoization; 70`,
};

/** "Paste Markdown" import in the Appendix A (templates) or B (patterns) format. */
export function ImportDialog({ kind }: { kind: "templates" | "patterns" }) {
  const demo = useDemo();
  const [open, setOpen] = useState(false);
  const [markdown, setMarkdown] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const { notify } = useToast();

  const submit = () =>
    startTransition(async () => {
      setError(null);
      const result = await importMarkdown(kind, markdown);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const { templates, patterns, codeExamples, links } = result.data;
      notify(
        kind === "templates"
          ? `Imported ${templates} template${templates === 1 ? "" : "s"} · ${codeExamples} code examples · ${links} links`
          : `Imported ${patterns} pattern${patterns === 1 ? "" : "s"} · ${links} links`,
      );
      setOpen(false);
      setMarkdown("");
      if (kind === "templates" && templates === 1 && result.data.firstSlug) {
        router.push(`/templates/${result.data.firstSlug}`);
      } else router.refresh();
    });

  if (demo) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <FileDown strokeWidth={1.5} />
          Paste Markdown
        </Button>
      </DialogTrigger>
      <DialogContent title={kind === "templates" ? "Import templates" : "Import patterns"}>
        <div className="flex flex-col gap-3 p-4">
          <p className="text-13 text-gray-11">
            {kind === "templates"
              ? "One or more templates: `# Name`, then `## Topic`, `## Signals`, `## Data structures`, `## Template` (with `### Example` + code), `## Time complexity`, `## Space complexity`, `## Variations`, `## Pitfalls`, `## Problems`."
              : "`## Section`, then `### Title` with `- **Topics:**`, `**Rule:**`, `**Why:**`, `**Example:**`, `**Trap:**`, `**Links:**` (template names; LeetCode numbers)."}{" "}
            Existing entries with the same name are updated.
          </p>
          <Textarea
            mono
            tabIndents
            rows={16}
            value={markdown}
            onChange={(event) => setMarkdown(event.target.value)}
            placeholder={PLACEHOLDER[kind]}
            aria-label="Markdown"
          />
          {error ? <p className="text-13 text-danger">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={submit} disabled={pending || !markdown.trim()}>
              {pending ? "Importing…" : "Import"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

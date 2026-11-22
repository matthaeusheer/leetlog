"use client";

import { ArrowDown, ArrowUp, Copy, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { type ChipOption, ChipSelect } from "@/components/ui/chip-select";
import { CodeBlock } from "@/components/ui/code-block";
import { useConfirm } from "@/components/ui/confirm";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Markdown } from "@/components/ui/markdown";
import { useToast } from "@/components/ui/toast";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { newId } from "@/lib/id";
import { templateToMarkdown } from "@/lib/knowledge/parse-templates";
import type { CodeExample, Template, Topic } from "@/lib/types";
import { deleteTemplate, type ExampleInput, saveTemplate, type TemplateFields } from "./actions";

const TEXT_SECTIONS = [
  ["signals", "Signals"],
  ["data_structures", "Data structures"],
] as const;
const AFTER_SECTIONS = [
  ["variations", "Variations"],
  ["pitfalls", "Pitfalls"],
] as const;

type Props = {
  template: Template;
  examples: CodeExample[];
  topics: Topic[];
  initialEditing: boolean;
  /** Problems + backlinks, rendered by the server page. */
  linksPanel: React.ReactNode;
  problemNames: { name: string; number: number | null }[];
};

export function TemplateDetail({
  template,
  examples,
  topics,
  initialEditing,
  linksPanel,
  problemNames,
}: Props) {
  const demo = useDemo();
  const [editing, setEditing] = useState(initialEditing && !demo);
  const topic = topics.find((item) => item.id === template.topic_id);
  const router = useRouter();
  const { notify } = useToast();
  const confirm = useConfirm();

  if (editing) {
    return (
      <TemplateEditor
        template={template}
        examples={examples}
        topics={topics}
        onDone={(slug) => {
          setEditing(false);
          if (slug && slug !== template.slug) router.replace(`/templates/${slug}`);
          else router.replace(`/templates/${template.slug}`);
          router.refresh();
        }}
      />
    );
  }

  const copyMarkdown = async () => {
    await navigator.clipboard.writeText(
      templateToMarkdown({
        name: template.name,
        topic: topic?.name ?? null,
        signals: template.signals,
        dataStructures: template.data_structures,
        timeComplexity: template.time_complexity,
        spaceComplexity: template.space_complexity,
        variations: template.variations,
        pitfalls: template.pitfalls,
        examples: examples.map(({ title, language, code }) => ({ title, language, code })),
        problems: problemNames,
      }),
    );
    notify("Copied as Markdown");
  };

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-wrap items-start justify-between gap-3 pt-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="font-semibold text-24 tracking-tight">{template.name}</h1>
          {topic ? (
            <Chip tint={topic.hue} className="self-start">
              {topic.name}
            </Chip>
          ) : null}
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
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="More actions">
                <MoreHorizontal strokeWidth={1.5} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={copyMarkdown}>
                <Copy strokeWidth={1.5} />
                Copy as Markdown
              </DropdownMenuItem>
              {demo ? null : (
                <DropdownMenuItem
                  className="text-danger"
                  onSelect={async () => {
                    if (!(await confirm({ title: `Delete “${template.name}”?` }))) return;
                    const result = await deleteTemplate(template.id);
                    if (!result.ok) return notify(result.error, "danger");
                    router.push("/templates");
                  }}
                >
                  <Trash2 strokeWidth={1.5} />
                  Delete template
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {TEXT_SECTIONS.map(([key, label]) => (
        <Section key={key} title={label} body={template[key]} />
      ))}

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold text-16">Template</h2>
        {examples.length ? (
          examples.map((example) => (
            <CodeBlock
              key={example.id}
              title={example.title}
              code={example.code}
              language={example.language}
            />
          ))
        ) : (
          <p className="text-13 text-gray-11">No code examples yet.</p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold text-16">Complexity</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1 rounded-card border border-gray-6 p-3">
            <span className="font-medium text-12 text-gray-11">Time</span>
            {template.time_complexity ? (
              <Markdown className="text-13">{template.time_complexity}</Markdown>
            ) : (
              <span className="text-13 text-gray-9">Not set</span>
            )}
          </div>
          <div className="flex flex-col gap-1 rounded-card border border-gray-6 p-3">
            <span className="font-medium text-12 text-gray-11">Space</span>
            {template.space_complexity ? (
              <Markdown className="text-13">{template.space_complexity}</Markdown>
            ) : (
              <span className="text-13 text-gray-9">Not set</span>
            )}
          </div>
        </div>
      </section>

      {AFTER_SECTIONS.map(([key, label]) => (
        <Section key={key} title={label} body={template[key]} />
      ))}

      {linksPanel}
    </article>
  );
}

function Section({ title, body }: { title: string; body: string | null }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold text-16">{title}</h2>
      {body ? <Markdown>{body}</Markdown> : <p className="text-13 text-gray-9">Not set</p>}
    </section>
  );
}

type EditableExample = ExampleInput & { key: string };

function TemplateEditor({
  template,
  examples,
  topics,
  onDone,
}: {
  template: Template;
  examples: CodeExample[];
  topics: Topic[];
  onDone: (slug: string | null) => void;
}) {
  const [fields, setFields] = useState<TemplateFields>({
    name: template.name,
    topic_id: template.topic_id,
    signals: template.signals,
    data_structures: template.data_structures,
    time_complexity: template.time_complexity,
    space_complexity: template.space_complexity,
    variations: template.variations,
    pitfalls: template.pitfalls,
  });
  const [items, setItems] = useState<EditableExample[]>(
    examples.map(({ id, title, language, code }) => ({ key: id, id, title, language, code })),
  );
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const topicOptions: ChipOption[] = topics.map((topic) => ({
    value: topic.id,
    label: topic.name,
    tint: topic.hue,
  }));

  const set = (key: keyof TemplateFields, value: string | null) =>
    setFields((current) => ({ ...current, [key]: value }));
  const updateItem = (key: string, patch: Partial<EditableExample>) =>
    setItems((list) => list.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  const move = (index: number, delta: number) =>
    setItems((list) => {
      const next = [...list];
      const [item] = next.splice(index, 1);
      next.splice(index + delta, 0, item);
      return next;
    });

  const save = () =>
    startTransition(async () => {
      setError(null);
      const result = await saveTemplate(
        template.id,
        fields,
        items.map(({ id, title, language, code }) => ({ id, title, language, code })),
      );
      if (!result.ok) setError(result.error);
      else onDone(result.data.slug);
    });

  return (
    <form
      className="flex flex-col gap-6 pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      onKeyDown={(event) => {
        if (event.key === "s" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          save();
        }
      }}
    >
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-2 border-gray-6 border-b bg-gray-1 px-4 py-3">
        <h1 className="font-semibold text-16">Editing template</h1>
        <div className="flex items-center gap-2">
          {error ? <span className="text-13 text-danger">{error}</span> : null}
          <Button variant="ghost" onClick={() => onDone(null)}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <Label htmlFor="template-name">Name</Label>
          <Input
            id="template-name"
            autoFocus={template.name.startsWith("Untitled template")}
            onFocus={(event) => event.target.select()}
            value={fields.name}
            onChange={(event) => set("name", event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label>Topic</Label>
          <ChipSelect
            ariaLabel="Topic"
            value={fields.topic_id}
            options={topicOptions}
            onChange={(value) => set("topic_id", value)}
          />
        </div>
      </div>

      {(
        [
          ["signals", "Signals"],
          ["data_structures", "Data structures"],
        ] as const
      ).map(([key, label]) => (
        <MarkdownField
          key={key}
          label={label}
          value={fields[key]}
          onChange={(value) => set(key, value)}
        />
      ))}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-16">Template</h2>
          <Button
            size="sm"
            onClick={() =>
              setItems((list) => [
                ...list,
                {
                  key: newId(),
                  title: `Example ${list.length + 1}`,
                  language: "python",
                  code: "",
                },
              ])
            }
          >
            <Plus strokeWidth={1.5} />
            Add example
          </Button>
        </div>
        {items.map((item, index) => (
          <div key={item.key} className="flex flex-col gap-2 rounded-card border border-gray-6 p-3">
            <div className="flex items-center gap-2">
              <Input
                aria-label="Example title"
                value={item.title}
                onChange={(event) => updateItem(item.key, { title: event.target.value })}
              />
              <Input
                aria-label="Language"
                className="w-col-sm"
                value={item.language}
                onChange={(event) => updateItem(item.key, { language: event.target.value })}
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Move up"
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp strokeWidth={1.5} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Move down"
                disabled={index === items.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown strokeWidth={1.5} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Remove example"
                onClick={() => setItems((list) => list.filter((entry) => entry.key !== item.key))}
              >
                <Trash2 strokeWidth={1.5} />
              </Button>
            </div>
            <Textarea
              mono
              tabIndents
              aria-label="Code"
              rows={Math.min(24, Math.max(6, item.code.split("\n").length + 1))}
              value={item.code}
              onChange={(event) => updateItem(item.key, { code: event.target.value })}
            />
          </div>
        ))}
      </section>

      {(
        [
          ["time_complexity", "Time complexity"],
          ["space_complexity", "Space complexity"],
          ["variations", "Variations"],
          ["pitfalls", "Pitfalls"],
        ] as const
      ).map(([key, label]) => (
        <MarkdownField
          key={key}
          label={label}
          value={fields[key]}
          onChange={(value) => set(key, value)}
        />
      ))}
    </form>
  );
}

/** Markdown textarea with a live preview beside it (stacked on narrow screens). */
export function MarkdownField({
  label,
  value,
  onChange,
  rows = 5,
}: {
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  rows?: number;
}) {
  const id = `field-${label.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Textarea
          id={id}
          tabIndents
          rows={rows}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
        />
        <div className="min-h-16 overflow-auto rounded-control border border-gray-6 border-dashed px-3 py-2">
          {value?.trim() ? (
            <Markdown className="text-13">{value}</Markdown>
          ) : (
            <span className="text-13 text-gray-9">Preview</span>
          )}
        </div>
      </div>
    </div>
  );
}

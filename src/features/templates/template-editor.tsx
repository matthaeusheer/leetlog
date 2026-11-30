"use client";

import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { ChipSelect } from "@/components/ui/chip-select";
import { CodeEditor } from "@/components/ui/code-editor";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { SECTION_LABEL } from "@/features/knowledge/detail-sheet";
import { EditorHeader, type EditorProps, EditorSheet } from "@/features/knowledge/editor-sheet";
import { MarkdownField } from "@/features/knowledge/markdown-field";
import { topicOptions } from "@/features/knowledge/topic-options";
import { TopicPicker } from "@/features/knowledge/topic-picker";
import { isUntouched } from "@/features/library/library-original";
import {
  draftLinksState,
  EDITOR_LINK_ROWS,
  LinksSections,
  useStoredLinks,
} from "@/features/links/editable-links";
import type { LinkedEntity } from "@/features/links/queries";
import { chipIds, joinFields, useSuggestions } from "@/features/links/use-suggestions";
import { DEFAULT_LANGUAGE, languageOptions } from "@/lib/code-languages";
import { newId } from "@/lib/id";
import { templateToMarkdown } from "@/lib/knowledge/parse-templates";
import type { Topic } from "@/lib/types";
import { createTemplate, deleteTemplate, saveTemplate, type TemplateFields } from "./actions";
import type { ExampleInput } from "./examples";
import type { TemplateEntry } from "./queries";

type EditableExample = ExampleInput & { key: string };

const fieldsOf = (template: TemplateEntry | null): TemplateFields => ({
  name: template?.name ?? "",
  topic_id: template?.topic_id ?? null,
  signals: template?.signals ?? null,
  data_structures: template?.data_structures ?? null,
  time_complexity: template?.time_complexity ?? null,
  space_complexity: template?.space_complexity ?? null,
  variations: template?.variations ?? null,
  pitfalls: template?.pitfalls ?? null,
});

/** The Editor's form for a template. */
export function TemplateEditor({
  entry: template,
  editor,
  gone,
  topics,
}: EditorProps<TemplateEntry> & { topics: Topic[] }) {
  const demo = useDemo();
  const { notify } = useToast();
  const [fields, setFields] = useState(() => fieldsOf(template));
  const [examples, setExamples] = useState<EditableExample[]>(() =>
    template
      ? template.examples.map(({ id, title, language, code }) => ({
          key: id,
          id,
          title,
          language,
          code,
        }))
      : [{ key: newId(), title: "", language: DEFAULT_LANGUAGE, code: "" }],
  );
  const [draftLinks, setDraftLinks] = useState<LinkedEntity[]>([]);
  // A stored template's links save as they change; a draft's go in with `createTemplate`.
  const stored = useStoredLinks(
    { kind: "template", id: template?.id ?? "" },
    template?.links ?? [],
  );
  const links = template ? stored : draftLinksState(draftLinks, setDraftLinks);
  const topicIds = fields.topic_id ? [fields.topic_id] : [];
  const suggestions = useSuggestions({
    kind: "template",
    ...(template ? { id: template.id } : {}),
    title: fields.name,
    text: joinFields(
      fields.signals,
      fields.data_structures,
      fields.time_complexity,
      fields.space_complexity,
      fields.variations,
      fields.pitfalls,
      ...examples.flatMap((example) => [example.title, example.code]),
    ),
    number: null,
    topicIds,
    links: links.links.map(({ kind, id }) => ({ kind, id })),
  });

  const set = (key: keyof TemplateFields, value: string | null) =>
    setFields((current) => ({ ...current, [key]: value }));
  const field = (
    key: Exclude<keyof TemplateFields, "name" | "topic_id">,
    label: string,
    rows = 4,
  ) => (
    <MarkdownField
      label={label}
      rows={rows}
      readOnly={demo}
      value={fields[key]}
      onChange={(value) => set(key, value)}
    />
  );
  const update = (key: string, patch: Partial<EditableExample>) =>
    setExamples((list) => list.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  const move = (index: number, delta: number) =>
    setExamples((list) => {
      const next = [...list];
      const [item] = next.splice(index, 1);
      next.splice(index + delta, 0, item);
      return next;
    });

  const save = () => {
    const stored = examples
      .filter((example) => example.id || example.title.trim() || example.code.trim())
      .map(({ id, title, language, code }) => ({ id, title, language, code }));
    return template
      ? saveTemplate(template.id, fields, stored, template.updated_at)
      : createTemplate(
          fields,
          stored,
          draftLinks.map(({ kind, id }) => ({ kind, id })),
        );
  };

  // What the form holds now, not what was stored.
  const copyMarkdown = async (links: TemplateEntry["links"]) => {
    await navigator.clipboard.writeText(
      templateToMarkdown({
        name: fields.name,
        topic: topics.find((topic) => topic.id === fields.topic_id)?.name ?? null,
        signals: fields.signals,
        dataStructures: fields.data_structures,
        timeComplexity: fields.time_complexity,
        spaceComplexity: fields.space_complexity,
        variations: fields.variations,
        pitfalls: fields.pitfalls,
        examples: examples.map(({ title, language, code }) => ({ title, language, code })),
        problems: links
          .filter((link) => link.kind === "problem")
          .map((link) => ({ name: link.title, number: link.number ?? null })),
      }),
    );
    notify("Copied as Markdown");
  };

  return (
    <EditorSheet
      kind="template"
      id={template?.id ?? null}
      name={template?.name ?? ""}
      value={[fields, examples, draftLinks]}
      editor={editor}
      gone={gone}
      onSave={save}
      onDelete={() => deleteTemplate(template?.id ?? "")}
      actions={
        template ? (
          <Button
            variant="ghost"
            className="px-2 sm:px-3"
            aria-label="Copy as Markdown"
            onClick={() => copyMarkdown(template.links)}
          >
            <Copy strokeWidth={1.5} />
            <span className="hidden sm:inline">Copy as Markdown</span>
          </Button>
        ) : null
      }
    >
      <EditorHeader
        id="template-name"
        label="Name"
        value={fields.name}
        onChange={(value) => set("name", value)}
        readOnly={demo}
        original={template ? isUntouched(template) : false}
        topics={
          <TopicPicker
            id="template-topic"
            label="Topic"
            options={topicOptions(topics)}
            value={topicIds}
            onChange={([topicId]) => set("topic_id", topicId ?? null)}
            disabled={demo}
            // One Topic: proposed only while it has none.
            suggestions={fields.topic_id ? [] : chipIds(suggestions.topic)}
          />
        }
        links={
          <LinksSections
            state={links}
            rows={EDITOR_LINK_ROWS}
            topics={topicIds}
            suggestions={suggestions}
          />
        }
      />

      {field("signals", "Signals")}
      {field("data_structures", "Data structures")}

      <section aria-label="Code examples" className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className={SECTION_LABEL}>Code examples</h3>
          {demo ? null : (
            <Button
              size="sm"
              onClick={() =>
                setExamples((list) => [
                  ...list,
                  { key: newId(), title: "", language: DEFAULT_LANGUAGE, code: "" },
                ])
              }
            >
              <Plus strokeWidth={1.5} />
              Add example
            </Button>
          )}
        </div>
        {examples.map((item, index) => (
          <div key={item.key} className="flex flex-col gap-2 rounded-card border border-gray-6 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                aria-label="Example title"
                placeholder={`Example ${index + 1}`}
                className="w-auto min-w-0 flex-1"
                readOnly={demo}
                value={item.title}
                onChange={(event) => update(item.key, { title: event.target.value })}
              />
              <ChipSelect
                ariaLabel="Language"
                className="w-col-sm"
                appearance="text"
                clearable={false}
                disabled={demo}
                value={item.language || DEFAULT_LANGUAGE}
                options={languageOptions(item.language).map((option) => ({
                  ...option,
                  tint: null,
                }))}
                onChange={(language) =>
                  update(item.key, { language: language ?? DEFAULT_LANGUAGE })
                }
              />
              {demo ? null : (
                <div className="flex">
                  {examples.length > 1 ? (
                    <>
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
                        disabled={index === examples.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown strokeWidth={1.5} />
                      </Button>
                    </>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove example"
                    onClick={() =>
                      setExamples((list) => list.filter((entry) => entry.key !== item.key))
                    }
                  >
                    <Trash2 strokeWidth={1.5} />
                  </Button>
                </div>
              )}
            </div>
            <CodeEditor
              aria-label="Code"
              language={item.language}
              readOnly={demo}
              value={item.code}
              onChange={(code) => update(item.key, { code })}
            />
          </div>
        ))}
      </section>

      {field("time_complexity", "Time Complexity", 2)}
      {field("space_complexity", "Space Complexity", 2)}
      {field("variations", "Variations")}
      {field("pitfalls", "Pitfalls")}
    </EditorSheet>
  );
}

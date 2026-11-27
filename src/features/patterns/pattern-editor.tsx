"use client";

import { useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Input, Label } from "@/components/ui/input";
import {
  type EditorProps,
  EditorSheet,
  TITLE_CELL,
  TOPIC_TITLE_ROW,
} from "@/features/knowledge/editor-sheet";
import { MarkdownField } from "@/features/knowledge/markdown-field";
import { topicOptions } from "@/features/knowledge/topic-options";
import { TopicPicker } from "@/features/knowledge/topic-picker";
import { isUntouched, MakeItYours } from "@/features/library/make-it-yours";
import {
  draftLinksState,
  LinksSections,
  PATTERN_LINK_ROWS,
  useStoredLinks,
} from "@/features/links/editable-links";
import type { LinkedEntity } from "@/features/links/queries";
import { chipIds, joinFields, useSuggestions } from "@/features/links/use-suggestions";
import type { Pattern, Topic } from "@/lib/types";
import { createPattern, deletePattern, type PatternFields, savePattern } from "./actions";
import { type PatternEntry, topicLinks } from "./topics";

const fieldsOf = (pattern: Pattern | null): PatternFields => ({
  title: pattern?.title ?? "",
  rule: pattern?.rule ?? "",
  why: pattern?.why ?? null,
  example: pattern?.example ?? null,
  trap: pattern?.trap ?? null,
});

/** The Editor's form for a pattern. */
export function PatternEditor({
  entry,
  editor,
  gone,
  topics,
}: EditorProps<PatternEntry> & { topics: Topic[] }) {
  const demo = useDemo();
  const pattern = entry?.pattern ?? null;
  const [fields, setFields] = useState(() => fieldsOf(pattern));
  const [draftLinks, setDraftLinks] = useState<LinkedEntity[]>([]);
  // A stored pattern's links save as they change; a draft's go in with `createPattern`. The Topic
  // picker and the link rows change the same list.
  const stored = useStoredLinks({ kind: "pattern", id: pattern?.id ?? "" }, entry?.links ?? []);
  const links = pattern ? stored : draftLinksState(draftLinks, setDraftLinks);
  const chosenTopics = topicLinks(links.links);
  const setTopics = (next: string[]) => {
    const added = topics
      .filter((topic) => next.includes(topic.id))
      .filter((topic) => !chosenTopics.some((link) => link.id === topic.id))
      .map((topic): LinkedEntity => ({ kind: "topic", id: topic.id, title: topic.name }));
    if (!pattern) {
      // One new list, so several changes at once do not overwrite each other.
      const kept = draftLinks.filter((link) => link.kind !== "topic" || next.includes(link.id));
      return setDraftLinks([...kept, ...added]);
    }
    // A Topic still being stored stays until it is: removing it would race its add.
    for (const link of chosenTopics)
      if (!link.pending && !next.includes(link.id)) stored.remove(link);
    for (const link of added) stored.add(link);
  };
  const set = (key: keyof PatternFields, value: string) =>
    setFields((current) => ({ ...current, [key]: value }));
  const suggestions = useSuggestions({
    kind: "pattern",
    ...(pattern ? { id: pattern.id } : {}),
    title: fields.title,
    text: joinFields(fields.rule, fields.why, fields.example, fields.trap),
    number: null,
    topicIds: chosenTopics.map((link) => link.id),
    links: links.links.map(({ kind, id }) => ({ kind, id })),
  });

  return (
    <EditorSheet
      kind="pattern"
      id={pattern?.id ?? null}
      name={pattern?.title ?? ""}
      value={[fields, draftLinks]}
      editor={editor}
      gone={gone}
      onSave={() =>
        pattern
          ? savePattern(pattern.id, fields, pattern.updated_at)
          : createPattern(
              fields,
              draftLinks.map(({ kind, id }) => ({ kind, id })),
            )
      }
      onDelete={() => deletePattern(pattern?.id ?? "")}
      banner={
        pattern && !demo && isUntouched(pattern) ? <MakeItYours whyNote={pattern.why_note} /> : null
      }
    >
      <div className={TOPIC_TITLE_ROW}>
        <TopicPicker
          id="pattern-topics"
          label="Topics"
          multiple
          options={topicOptions(topics)}
          value={chosenTopics.map((link) => link.id)}
          onChange={setTopics}
          disabled={demo}
          suggestions={chipIds(suggestions.topic)}
        />
        <div className={TITLE_CELL}>
          <Label htmlFor="pattern-title">Title</Label>
          <Input
            id="pattern-title"
            data-autofocus
            required
            readOnly={demo}
            value={fields.title}
            onChange={(event) => set("title", event.target.value)}
          />
        </div>
      </div>
      <MarkdownField
        label="Rule"
        rows={2}
        required
        readOnly={demo}
        value={fields.rule}
        onChange={(value) => set("rule", value)}
      />
      {(
        [
          ["why", "Why"],
          ["example", "Example"],
          ["trap", "Trap"],
        ] as const
      ).map(([key, label]) => (
        <MarkdownField
          key={key}
          label={label}
          readOnly={demo}
          value={fields[key]}
          onChange={(value) => set(key, value)}
        />
      ))}
      {/* Its Topics are in the picker, so they show nowhere else. */}
      <LinksSections
        state={links}
        rows={PATTERN_LINK_ROWS}
        hide={["topic"]}
        suggestions={suggestions}
      />
    </EditorSheet>
  );
}

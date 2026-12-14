import type { LanguageSupport } from "@codemirror/language";

/**
 * The languages a code example can be written in: one entry each. `value` is what is stored
 * (and names the Shiki grammar), `label` what the dropdown shows, `indent` one indent level,
 * `editor` loads the code editor's grammar (fetched only when an editor opens).
 */
export type CodeLanguage = {
  value: string;
  label: string;
  indent: string;
  editor: () => Promise<LanguageSupport>;
};

export const CODE_LANGUAGES: CodeLanguage[] = [
  {
    value: "python",
    label: "Python",
    indent: "    ",
    editor: () => import("@codemirror/lang-python").then(({ python }) => python()),
  },
];

export const DEFAULT_LANGUAGE = "python";

/** The registry entry for a stored value; the default one for a value it does not know. */
export function codeLanguage(value: string): CodeLanguage {
  return (
    CODE_LANGUAGES.find((language) => language.value === value) ??
    (CODE_LANGUAGES.find((language) => language.value === DEFAULT_LANGUAGE) as CodeLanguage)
  );
}

/**
 * The dropdown's options. A stored value outside the registry (typed before the dropdown
 * existed) stays selectable as typed, so opening and saving an example never changes it.
 */
export function languageOptions(current: string): { value: string; label: string }[] {
  const options = CODE_LANGUAGES.map(({ value, label }) => ({ value, label }));
  return current && !options.some((option) => option.value === current)
    ? [...options, { value: current, label: current }]
    : options;
}

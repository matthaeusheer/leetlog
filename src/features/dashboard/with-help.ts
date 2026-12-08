/**
 * The Dashboard counts an Imported Problem (solved on the site, how is unknown) as solved with
 * help: one faded fill for both, no gray kind of its own.
 */
export function foldImported<T extends { assisted: number; imported?: number }>({
  imported = 0,
  ...row
}: T): Omit<T, "imported"> {
  return { ...row, assisted: row.assisted + imported };
}

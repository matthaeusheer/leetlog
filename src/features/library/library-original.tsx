import { Chip } from "@/components/ui/chip";

/** A copy from the Library that its owner has not changed yet. */
export const isUntouched = (copy: {
  library_item_id?: string | null;
  touched_at?: string | null;
}) => Boolean(copy.library_item_id) && !copy.touched_at;

/** The mark of an untouched copy, on its card and in its Editor: quiet, gone once it is edited. */
export function LibraryOriginal() {
  return <Chip className="shrink-0">Library original</Chip>;
}

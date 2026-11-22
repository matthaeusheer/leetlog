import { Chip } from "@/components/ui/chip";

/** A copy from the Library that its owner has not changed yet. */
export const isUntouched = (copy: {
  library_item_id?: string | null;
  touched_at?: string | null;
}) => Boolean(copy.library_item_id) && !copy.touched_at;

/** The mark on a list card: quiet, and gone once the copy is edited. */
export function UntouchedMark() {
  return <Chip className="shrink-0">From library, untouched</Chip>;
}

/** On top of the Editor while the copy is untouched: the nudge to write it in your own words. */
export function MakeItYours({ whyNote }: { whyNote: string | null }) {
  return (
    <aside
      aria-label="Make it yours"
      className="mx-4 mt-4 flex flex-col gap-1 rounded-card border border-gray-6 bg-gray-2 px-3 py-2"
    >
      <p className="font-medium text-14 text-gray-12">Make it yours</p>
      <p className="text-13 text-gray-11">Rewrite one section in your own words, then save.</p>
      {whyNote ? <p className="text-13 text-gray-11">Why you added it: {whyNote}</p> : null}
    </aside>
  );
}

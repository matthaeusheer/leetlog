"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ChipOption, ChipSelect } from "@/components/ui/chip-select";

/** Topic filter stored in `?topic=<id>`, so filtered views are linkable. */
export function TopicFilter({ options }: { options: ChipOption[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (
    <ChipSelect
      ariaLabel="Filter by topic"
      className="w-col-md"
      placeholder="All topics"
      value={searchParams.get("topic")}
      options={options}
      onChange={(value) => {
        const params = new URLSearchParams(searchParams.toString());
        if (value) params.set("topic", value);
        else params.delete("topic");
        const query = params.toString();
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      }}
    />
  );
}

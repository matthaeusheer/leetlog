"use client";

import { FilterBar } from "./filter-bar";

const noop = () => {};

/**
 * The Filter bar of a list page while its data loads: the real component with nothing to filter,
 * so the loading shell and the page cannot drift apart.
 */
export function FilterBarPlaceholder({ placeholder }: { placeholder: string }) {
  return (
    <FilterBar
      search={{ value: "", onChange: noop, label: "Search", placeholder }}
      fields={[
        { id: "topics", label: "Topic", active: false, connector: "is", summary: "", editor: null },
      ]}
      editing={null}
      onEditingChange={noop}
      pending={[]}
      onPendingChange={noop}
      onRemove={noop}
      onClear={noop}
      summary={null}
    />
  );
}

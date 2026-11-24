"use client";

import { Command as C } from "cmdk";
import { Search } from "lucide-react";
import type * as React from "react";
import { cn } from "@/lib/cn";

export function Command({ className, ...props }: React.ComponentProps<typeof C>) {
  return <C className={cn("flex flex-col text-gray-12", className)} {...props} />;
}

export function CommandInput({ className, ...props }: React.ComponentProps<typeof C.Input>) {
  return (
    <div className="flex h-8 items-center gap-2 border-gray-6 border-b px-2">
      <Search className="size-4 shrink-0 text-gray-9" strokeWidth={1.5} />
      <C.Input
        className={cn(
          "h-full w-full bg-transparent text-16 outline-none placeholder:text-gray-9 sm:text-13",
          className,
        )}
        {...props}
      />
    </div>
  );
}

export function CommandList({ className, ...props }: React.ComponentProps<typeof C.List>) {
  return <C.List className={cn("max-h-popover overflow-y-auto p-1", className)} {...props} />;
}

export function CommandEmpty(props: React.ComponentProps<typeof C.Empty>) {
  return <C.Empty className="px-2 py-3 text-13 text-gray-11" {...props} />;
}

export function CommandGroup({ className, ...props }: React.ComponentProps<typeof C.Group>) {
  return (
    <C.Group
      className={cn(
        "[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-12 [&_[cmdk-group-heading]]:text-gray-11",
        className,
      )}
      {...props}
    />
  );
}

export function CommandItem({ className, ...props }: React.ComponentProps<typeof C.Item>) {
  return (
    <C.Item
      className={cn(
        "flex min-h-8 cursor-default select-none items-center gap-2 rounded-control px-2 text-13 outline-none data-[selected=true]:bg-gray-4 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-gray-11",
        className,
      )}
      {...props}
    />
  );
}

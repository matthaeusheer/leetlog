import type * as React from "react";
import { cn } from "@/lib/cn";

/** The landing page's content column, shared by the nav, footer and every section. */
export function LandingContainer({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-content px-4 lg:px-8", className)} {...props} />;
}

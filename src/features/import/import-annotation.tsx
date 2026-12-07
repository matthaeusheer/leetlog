"use client";

import { History } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Annotation } from "@/components/ui/annotation";
import { Button } from "@/components/ui/button";
import type { AnnotationChoice } from "@/lib/annotations";
import { chooseAnnotation } from "../annotations/actions";

/** The Import offer on the Dashboard (#476), for users who have Problems but never imported. */
export function ImportAnnotation() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  // Gone at once; a failed save only means it may come back on a later visit.
  const choose = (choice: AnnotationChoice) => {
    setOpen(false);
    void chooseAnnotation("import", choice).catch(() => {});
  };
  return (
    <Annotation
      icon={History}
      title="Import your history"
      description="Bring your LeetCode and NeetCode attempts into LeetLog."
      action={
        <Button size="sm" variant="primary" asChild>
          <Link href="/import">Import</Link>
        </Button>
      }
      onLater={() => choose("later")}
      onNever={() => choose("never")}
      more={{ href: "/settings#import", label: "Settings" }}
    />
  );
}

"use client";

import { ThemeSwitch } from "@/components/shell/theme";
import { CardBody } from "@/components/ui/card";

/** Dark, Light or System: saves on change, per browser (the rail's toggle sets the same). */
export function ThemeCard() {
  return (
    <CardBody title="Theme">
      <ThemeSwitch />
    </CardBody>
  );
}

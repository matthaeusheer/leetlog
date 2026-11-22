import { ListPlus } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

/** Shown instead of the dashboard grid until the first Problem or Attempt exists. */
export function Welcome() {
  return (
    <Card>
      <EmptyState
        className="px-6 py-10"
        icon={ListPlus}
        title="Welcome to leetlog"
        description="Log the LeetCode problems you work on and when you solve them. This dashboard fills in with your streak, redo reminders, topic coverage and a heatmap as you go."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="primary">
              <Link href="/tracker">Log your first attempt</Link>
            </Button>
            <Button asChild>
              <Link href="/templates">Write a template</Link>
            </Button>
            <Button asChild>
              <Link href="/patterns">Add a pattern</Link>
            </Button>
          </div>
        }
      />
    </Card>
  );
}

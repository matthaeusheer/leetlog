import Link from "next/link";
import { Wordmark } from "@/components/shell/wordmark";
import { Button } from "@/components/ui/button";

/** 404 for unknown URLs and `notFound()` calls. Next adds noindex automatically. */
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-screen-safe max-w-dialog flex-col items-start justify-center gap-4 px-4">
      <Wordmark className="size-6" />
      <p className="font-mono text-12 text-fg-faint">404</p>
      <h1 className="font-semibold text-20 text-fg tracking-tight">Page not found</h1>
      <p className="text-14 text-fg-muted">
        That page does not exist, or it moved. Check the address, or head back.
      </p>
      <div className="flex items-center gap-2 pt-1">
        <Button asChild variant="primary">
          <Link href="/">Open LeetLog</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/home">Home page</Link>
        </Button>
      </div>
    </div>
  );
}

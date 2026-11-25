/**
 * The red "Test" pill, top right of every page on the Test environment and PR previews (the root
 * layout renders it only when `isTestEnvironment()`). It sits in its own strip above the page
 * instead of floating, so it never covers a header control; `--env-badge-h` takes the strip's
 * height out of `min-h-page`, `h-viewport` and the hero.
 */
export function EnvBadge() {
  return (
    <div data-env-badge className="flex h-6 items-center justify-end px-4">
      <span className="rounded-full bg-env-badge px-2 font-semibold text-12 text-env-badge-text uppercase">
        Test
      </span>
    </div>
  );
}

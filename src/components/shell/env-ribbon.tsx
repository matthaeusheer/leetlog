/**
 * The red "TEST" sash across the top-right corner of every page on the Test environment and PR
 * previews (the root layout renders it only when `isTestEnvironment()`, and sets
 * `data-test-env` on <html>). Fixed, click-through, below dialogs and popovers (z-40 < z-50).
 * Header actions stay clear of it through `me-ribbon`. Geometry: `.env-ribbon` in globals.css.
 */
export function EnvRibbon() {
  return (
    <div data-env-ribbon className="env-ribbon">
      <span className="sr-only">Test environment</span>
      <div
        aria-hidden
        className="env-ribbon-sash bg-env-ribbon font-semibold text-env-ribbon-text uppercase"
      >
        Test
      </div>
    </div>
  );
}

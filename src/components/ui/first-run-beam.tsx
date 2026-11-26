/**
 * The First-run hint's beam (GLOSSARY.md): put it inside the control it points at, which needs
 * `relative`. It races twice around the control's edge and is gone; it changes no size and takes
 * no click. Mount it again to run it again. Styles: `first-run-beam` in tokens.css.
 */
export function FirstRunBeam() {
  return <span aria-hidden data-first-run-beam className="first-run-beam" />;
}

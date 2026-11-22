import { LAMP_GRID, type LitCell, lampGridCells } from "./lamp-grid";

const STEP = LAMP_GRID.cell + LAMP_GRID.gap;
const WIDTH = LAMP_GRID.cols * STEP - LAMP_GRID.gap;
const HEIGHT = LAMP_GRID.rows * STEP - LAMP_GRID.gap;
const CELLS = lampGridCells();

/**
 * All cells of one level as a single path: the markup is sent twice (HTML and the Server
 * Component payload), so one element per cell was most of the page. Each cell is a square
 * inset by the corner radius, and a round-joined stroke of twice that radius grows it back to
 * the full cell with rounded corners.
 */
export function cellsPath(level: LitCell["level"]): string {
  const { cell, radius } = LAMP_GRID;
  const side = cell - 2 * radius;
  return CELLS.filter((lit) => lit.level === level)
    .map(
      (lit) => `M${lit.col * STEP + radius} ${lit.row * STEP + radius}h${side}v${side}h-${side}z`,
    )
    .join("");
}

const LEVELS = [1, 2, 3, 4] as const;

/**
 * The lamp as plain markup, rendered only inside `<noscript>` (no JavaScript,
 * crawlers): a white glow hugging the "L" and the lit heatmap cells. With
 * JavaScript, HeatmapLamp's canvas is the only renderer and fades in once its
 * first frame is drawn, so the hero never swaps one look for another. Sits
 * inside the mark (`lamp-root`), behind the black "L". Sizes are in the mark's
 * own units; see tokens.css.
 */
export function LampStatic() {
  return (
    <div aria-hidden="true" data-lamp-static className="lamp-static -z-10">
      <svg viewBox="6.5 5.75 20 20" className="lamp-static-glow" aria-hidden="true">
        <path
          d="M11 8.5v14.5h11"
          stroke="var(--hero-mark)"
          strokeWidth="3.5"
          fill="none"
          strokeLinecap="square"
        />
      </svg>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="lamp-static-band" aria-hidden="true">
        {LEVELS.map((level) => (
          <path
            key={level}
            d={cellsPath(level)}
            fill={`var(--heat-${level})`}
            stroke={`var(--heat-${level})`}
            strokeWidth={LAMP_GRID.radius * 2}
            strokeLinejoin="round"
          />
        ))}
      </svg>
    </div>
  );
}

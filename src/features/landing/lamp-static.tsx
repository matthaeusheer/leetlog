import { LAMP_GRID, lampGridCells } from "./lamp-grid";

const STEP = LAMP_GRID.cell + LAMP_GRID.gap;
const WIDTH = LAMP_GRID.cols * STEP - LAMP_GRID.gap;
const HEIGHT = LAMP_GRID.rows * STEP - LAMP_GRID.gap;
const CELLS = lampGridCells();

/**
 * The lamp as plain server-rendered markup: a white glow hugging the "L" and
 * the lit heatmap cells, so the hero is lit at first paint, before any
 * JavaScript has loaded. HeatmapLamp's canvas (finer light, grain, motion)
 * fades in over it once it has drawn its first frame and marks this layer
 * `data-ready`, which fades it out. Sits inside the mark (`lamp-root`), behind
 * the black "L". Sizes are in the mark's own units; see tokens.css.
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
        {CELLS.map((cell) => (
          <rect
            key={`${cell.col}-${cell.row}`}
            x={cell.col * STEP}
            y={cell.row * STEP}
            width={LAMP_GRID.cell}
            height={LAMP_GRID.cell}
            rx={LAMP_GRID.radius}
            fill={`var(--heat-${cell.level})`}
          />
        ))}
      </svg>
    </div>
  );
}

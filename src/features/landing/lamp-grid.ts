/**
 * The hero's decorative heatmap: a fixed, deterministic pattern (the same on
 * every load) that is denser toward the centre, where the lamp sits. Not real
 * data.
 */
export const LAMP_GRID = { cols: 72, rows: 36, cell: 16, gap: 4 } as const;

export type LitCell = { col: number; row: number; level: 1 | 2 | 3 | 4 };

/** A stable pseudo-random value in [0, 1) for a cell and a channel. */
function hash(col: number, row: number, salt: number) {
  let h = (col * 374761393 + row * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Lit cells only: unlit ones are the grid's background pattern. Activity
 * comes in streaks and quiet patches (a slow wave field), and thins out with
 * distance from the centre.
 */
export function lampGridCells(): LitCell[] {
  const { cols, rows } = LAMP_GRID;
  const cells: LitCell[] = [];
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows; row++) {
      const dx = (col + 0.5) / cols - 0.5;
      const dy = (row + 0.5) / rows - 0.5;
      const distance = Math.min(1, Math.hypot(dx * 1.6, dy * 2.2));
      const centre = (1 - distance) ** 1.4;
      // Streaks and rest weeks, like a real practice log.
      const wave =
        0.5 + 0.3 * Math.sin(col * 0.45 + row * 0.12) + 0.2 * Math.sin(col * 0.11 - row * 0.37);
      const activity = centre * (0.35 + 0.65 * wave);
      if (hash(col, row, 1) > activity * 1.35) continue;
      const strength = activity * 0.7 + hash(col, row, 2) * 0.45;
      const level = strength > 0.75 ? 4 : strength > 0.55 ? 3 : strength > 0.35 ? 2 : 1;
      cells.push({ col, row, level });
    }
  }
  return cells;
}

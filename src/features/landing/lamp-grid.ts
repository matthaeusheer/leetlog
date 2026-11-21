/**
 * The hero's decorative heatmap: one GitHub-style year (53 weeks × 7 days,
 * the dashboard's cell size) in a fixed, deterministic pattern, the same on
 * every load. Activity is densest mid-year, where the lamp sits. Not real
 * data.
 */
export const LAMP_GRID = { cols: 53, rows: 7, cell: 11, gap: 3, radius: 2 } as const;

export type LitCell = { col: number; row: number; level: 1 | 2 | 3 | 4 };

/** A stable pseudo-random value in [0, 1) for a cell and a channel. */
function hash(col: number, row: number, salt: number) {
  let h = (col * 374761393 + row * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Lit cells only: unlit ones are the grid's background pattern. Practice
 * comes in streaks and rest weeks (a slow wave over the weeks), weekends a
 * little quieter, and the year busiest in the middle.
 */
export function lampGridCells(): LitCell[] {
  const { cols, rows } = LAMP_GRID;
  const cells: LitCell[] = [];
  for (let col = 0; col < cols; col++) {
    const fromMiddle = Math.abs((col + 0.5) / cols - 0.5) * 2;
    const season = 0.45 + 0.55 * (1 - fromMiddle) ** 1.5;
    const streak = 0.55 + 0.3 * Math.sin(col * 0.7) + 0.15 * Math.sin(col * 0.23 + 2);
    for (let row = 0; row < rows; row++) {
      const weekend = row === 0 || row === 6 ? 0.7 : 1;
      const activity = season * streak * weekend;
      if (hash(col, row, 1) > activity) continue;
      const strength = activity * 0.6 + hash(col, row, 2) * 0.5;
      const level = strength > 0.8 ? 4 : strength > 0.6 ? 3 : strength > 0.4 ? 2 : 1;
      cells.push({ col, row, level });
    }
  }
  return cells;
}

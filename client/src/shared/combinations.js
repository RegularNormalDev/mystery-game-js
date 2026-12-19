// The sizes of each scale row, to label the engine's results.

/**
 * Every combination of the listed values, the last list varying first, which
 * is the order the engine's scale runs report in.
 *
 * @example
 * combinations({ global: [5, 6], players: [2] }); // 2 combinations
 *
 * @param {Record<string, number[]>} lists
 * @returns {Record<string, number>[]}
 */
export function combinations(lists) {
  let rows = [{}];
  for (const [name, values] of Object.entries(lists)) {
    rows = rows.flatMap((row) =>
      values.map((value) => ({ ...row, [name]: value })),
    );
  }
  return rows;
}

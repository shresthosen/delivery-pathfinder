/**
 * animation.js
 *
 * Steps a Grid through an algorithm's { visited, path } result over time,
 * so the search appears to "sweep" across the grid instead of snapping in
 * all at once.
 *
 * Depends on: grid.js (for the Grid instance passed in)
 */

// Maps the speed slider value (1–5) to a per-cell delay in milliseconds.
const SPEED_DELAYS = { 1: 60, 2: 35, 3: 18, 4: 8, 5: 2 };
const SPEED_LABELS = { 1: 'Slowest', 2: 'Slow', 3: 'Medium', 4: 'Faster', 5: 'Fastest' };

/**
 * Animates the visited-node sweep, then the final path, then calls onDone.
 *
 * @param {Grid}     grid
 * @param {{r,c}[]}  visitedCells  - cells in exploration order (excludes source/dest)
 * @param {{r,c}[]}  pathCells     - shortest path cells, source → dest (may be empty)
 * @param {number}   speed         - 1 (slowest) to 5 (fastest)
 * @param {Function} onDone        - called with no args once animation finishes
 * @returns {Function} a cancel() function to stop the animation early
 */
function animateSearch(grid, visitedCells, pathCells, speed, onDone) {
  const delay = SPEED_DELAYS[speed] ?? SPEED_DELAYS[4];
  let cancelled = false;
  let timeoutId = null;

  function paintVisited(i) {
    if (cancelled) return;

    if (i >= visitedCells.length) {
      // Visited sweep done — move on to the path reveal
      timeoutId = setTimeout(() => paintPath(0), Math.max(delay * 3, 30));
      return;
    }

    const { r, c } = visitedCells[i];
    if (grid.getState(r, c) === 'empty') {
      grid.setState(r, c, 'visited');
    }

    timeoutId = setTimeout(() => paintVisited(i + 1), delay);
  }

  function paintPath(i) {
    if (cancelled) return;

    if (i >= pathCells.length) {
      onDone();
      return;
    }

    const { r, c } = pathCells[i];
    // Don't overwrite the source/dest coloring
    const cur = grid.getState(r, c);
    if (cur !== 'source' && cur !== 'dest') {
      grid.setState(r, c, 'path');
    }

    // Path reveal is a bit slower/more deliberate than the sweep
    timeoutId = setTimeout(() => paintPath(i + 1), Math.max(delay, 12));
  }

  paintVisited(0);

  return function cancel() {
    cancelled = true;
    if (timeoutId) clearTimeout(timeoutId);
  };
}

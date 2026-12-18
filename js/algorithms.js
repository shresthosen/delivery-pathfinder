/**
 * algorithms.js
 *
 * Pure pathfinding functions — no DOM access, no side effects.
 * Each function takes a Grid instance and source/dest as { r, c } objects.
 *
 * Return value for all algorithms:
 *   {
 *     visited:  Array of { r, c } in the order they were explored
 *     path:     Array of { r, c } from source → dest (empty array if no path found)
 *     distance: Number of steps in the shortest path (Infinity if none)
 *   }
 *
 * Depends on: grid.js (for Grid class and CellState)
 */


// ── Shared helper ─────────────────────────────────────────────────────────────

/**
 * Reconstructs the path from the prev[] array produced by each algorithm.
 * Traces backwards from dest to source using stored parent indices.
 *
 * @param {number[]} prev     - Array where prev[i] = parent index of node i
 * @param {number}   srcIdx   - Flat index of the source cell
 * @param {number}   dstIdx   - Flat index of the destination cell
 * @param {Function} fromIndex - Converts flat index → { r, c }
 * @returns {{ r: number, c: number }[]} Path from source to dest, or []
 */
function reconstructPath(prev, srcIdx, dstIdx, fromIndex) {
  const path = [];
  let cur = dstIdx;

  // Walk backwards through the prev chain
  while (cur !== -1 && cur !== srcIdx) {
    path.unshift(fromIndex(cur));
    cur = prev[cur];
  }

  // If we reached the source, the path is valid
  if (cur === srcIdx) {
    path.unshift(fromIndex(srcIdx));
    return path;
  }

  return []; // dest was unreachable
}


// ── Dijkstra's Algorithm ──────────────────────────────────────────────────────

/**
 * Dijkstra's shortest path algorithm.
 *
 * Explores nodes in order of their cumulative distance from the source.
 * On an unweighted grid this is equivalent to BFS, but the structure
 * generalises naturally to weighted graphs.
 *
 * Time complexity:  O(V² ) with simple array-based priority queue (fine for small grids)
 * Space complexity: O(V)
 */
function dijkstra(grid, src, dst) {
  const total = grid.rows * grid.cols;
  const dist  = new Array(total).fill(Infinity);
  const prev  = new Array(total).fill(-1);
  const visited     = new Set();
  const visitedOrder = [];          // for animation — order cells were explored

  const toIdx    = (r, c) => grid.toIndex(r, c);
  const fromIdx  = (i)    => grid.fromIndex(i);

  const srcIdx = toIdx(src.r, src.c);
  const dstIdx = toIdx(dst.r, dst.c);

  dist[srcIdx] = 0;

  // Simple array used as a min-priority queue (sorted before each dequeue)
  // A real heap would be faster, but for a 14×20 grid this is negligible
  const pq = [[0, srcIdx]];   // [distance, index]

  while (pq.length > 0) {
    // Grab the unvisited node with smallest distance
    pq.sort((a, b) => a[0] - b[0]);
    const [d, u] = pq.shift();

    if (visited.has(u)) continue;
    visited.add(u);

    // Record for animation (skip source and dest — they have their own colours)
    if (u !== srcIdx && u !== dstIdx) {
      visitedOrder.push(fromIdx(u));
    }

    if (u === dstIdx) break;   // reached destination — stop early

    const { r, c } = fromIdx(u);

    for (const [nr, nc] of grid.getNeighbors(r, c)) {
      const v = toIdx(nr, nc);
      if (visited.has(v)) continue;

      const newDist = d + 1;   // uniform edge weight of 1
      if (newDist < dist[v]) {
        dist[v] = newDist;
        prev[v] = u;
        pq.push([newDist, v]);
      }
    }
  }

  const path = dist[dstIdx] === Infinity
    ? []
    : reconstructPath(prev, srcIdx, dstIdx, fromIdx);

  return {
    visited:  visitedOrder,
    path:     path,
    distance: dist[dstIdx],
  };
}


// ── Breadth-First Search ──────────────────────────────────────────────────────

/**
 * BFS explores nodes level by level (like ripples in water).
 * On an unweighted grid it guarantees the shortest path in terms of hops.
 *
 * Time complexity:  O(V)
 * Space complexity: O(V)
 */
function bfs(grid, src, dst) {
  const prev         = new Array(grid.rows * grid.cols).fill(-1);
  const visited      = new Set();
  const visitedOrder = [];

  const toIdx   = (r, c) => grid.toIndex(r, c);
  const fromIdx = (i)    => grid.fromIndex(i);

  const srcIdx = toIdx(src.r, src.c);
  const dstIdx = toIdx(dst.r, dst.c);

  visited.add(srcIdx);
  const queue = [srcIdx];

  while (queue.length > 0) {
    const u = queue.shift();

    if (u === dstIdx) break;

    const { r, c } = fromIdx(u);

    for (const [nr, nc] of grid.getNeighbors(r, c)) {
      const v = toIdx(nr, nc);
      if (visited.has(v)) continue;

      visited.add(v);
      prev[v] = u;

      if (v !== dstIdx) visitedOrder.push({ r: nr, c: nc });
      queue.push(v);
    }
  }

  const path = (prev[dstIdx] === -1 && dstIdx !== srcIdx)
    ? []
    : reconstructPath(prev, srcIdx, dstIdx, fromIdx);

  return {
    visited:  visitedOrder,
    path:     path,
    distance: path.length > 0 ? path.length - 1 : Infinity,
  };
}


// ── A* Search ────────────────────────────────────────────────────────────────

/**
 * A* uses a heuristic to guide its search towards the destination,
 * which means it typically explores far fewer nodes than Dijkstra or BFS.
 *
 * The heuristic here is Manhattan distance, which is admissible (never
 * overestimates) on a 4-directional grid — so A* is guaranteed optimal.
 *
 * f(n) = g(n) + h(n)
 *   g(n) = actual cost from source to n
 *   h(n) = estimated cost from n to destination (Manhattan distance)
 *
 * Time complexity:  O(V log V) with a proper heap; O(V²) here
 * Space complexity: O(V)
 */
function aStar(grid, src, dst) {
  const total = grid.rows * grid.cols;
  const g     = new Array(total).fill(Infinity);   // cost from source
  const f     = new Array(total).fill(Infinity);   // g + heuristic
  const prev  = new Array(total).fill(-1);
  const visited     = new Set();
  const visitedOrder = [];

  const toIdx   = (r, c) => grid.toIndex(r, c);
  const fromIdx = (i)    => grid.fromIndex(i);

  // Manhattan distance heuristic
  const heuristic = (r1, c1, r2, c2) => Math.abs(r1 - r2) + Math.abs(c1 - c2);

  const srcIdx = toIdx(src.r, src.c);
  const dstIdx = toIdx(dst.r, dst.c);

  g[srcIdx] = 0;
  f[srcIdx] = heuristic(src.r, src.c, dst.r, dst.c);

  const openList = [[f[srcIdx], srcIdx]];   // [f-score, index]

  while (openList.length > 0) {
    openList.sort((a, b) => a[0] - b[0]);
    const [, u] = openList.shift();

    if (visited.has(u)) continue;
    visited.add(u);

    if (u !== srcIdx && u !== dstIdx) {
      visitedOrder.push(fromIdx(u));
    }

    if (u === dstIdx) break;

    const { r, c } = fromIdx(u);

    for (const [nr, nc] of grid.getNeighbors(r, c)) {
      const v = toIdx(nr, nc);
      if (visited.has(v)) continue;

      const tentativeG = g[u] + 1;
      if (tentativeG < g[v]) {
        g[v]    = tentativeG;
        f[v]    = tentativeG + heuristic(nr, nc, dst.r, dst.c);
        prev[v] = u;
        openList.push([f[v], v]);
      }
    }
  }

  const path = g[dstIdx] === Infinity
    ? []
    : reconstructPath(prev, srcIdx, dstIdx, fromIdx);

  return {
    visited:  visitedOrder,
    path:     path,
    distance: g[dstIdx],
  };
}

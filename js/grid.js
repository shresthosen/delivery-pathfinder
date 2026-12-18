/**
 * grid.js
 *
 * Grid class — owns the DOM grid of cells and their logical state.
 * Exposes the small interface algorithms.js depends on:
 *   grid.rows, grid.cols, grid.toIndex(r,c), grid.fromIndex(i), grid.getNeighbors(r,c)
 *
 * Cell state is one of: "empty", "wall", "source", "dest", "visited", "path"
 */

const ROWS = 14;
const COLS = 20;

class Grid {
  constructor(containerEl, rows = ROWS, cols = COLS) {
    this.container = containerEl;
    this.rows = rows;
    this.cols = cols;

    // Flat array of cell state, indexed by r * cols + c
    this.state = new Array(rows * cols).fill('empty');

    // Flat array of the actual DOM elements, same indexing
    this.cells = new Array(rows * cols);

    this.sourceIdx = null;
    this.destIdx = null;

    this._buildDom();
  }

  // ── Index helpers (used directly by algorithms.js) ──────────────────────

  toIndex(r, c) {
    return r * this.cols + c;
  }

  fromIndex(i) {
    return { r: Math.floor(i / this.cols), c: i % this.cols };
  }

  inBounds(r, c) {
    return r >= 0 && r < this.rows && c >= 0 && c < this.cols;
  }

  /**
   * Returns walkable 4-directional neighbors of (r, c) as [nr, nc] pairs.
   * Excludes out-of-bounds cells and walls.
   */
  getNeighbors(r, c) {
    const deltas = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const result = [];
    for (const [dr, dc] of deltas) {
      const nr = r + dr;
      const nc = c + dc;
      if (!this.inBounds(nr, nc)) continue;
      if (this.state[this.toIndex(nr, nc)] === 'wall') continue;
      result.push([nr, nc]);
    }
    return result;
  }

  // ── DOM construction ─────────────────────────────────────────────────────

  _buildDom() {
    this.container.innerHTML = '';
    this.container.style.gridTemplateColumns = `repeat(${this.cols}, 1fr)`;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const idx = this.toIndex(r, c);
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.r = r;
        cell.dataset.c = c;
        this.container.appendChild(cell);
        this.cells[idx] = cell;
      }
    }
  }

  // ── State management ────────────────────────────────────────────────────

  getState(r, c) {
    return this.state[this.toIndex(r, c)];
  }

  setState(r, c, newState) {
    const idx = this.toIndex(r, c);
    const oldState = this.state[idx];

    // Keep sourceIdx/destIdx in sync
    if (oldState === 'source') this.sourceIdx = null;
    if (oldState === 'dest') this.destIdx = null;

    if (newState === 'source') {
      // Only one warehouse at a time — clear the previous one
      if (this.sourceIdx !== null && this.sourceIdx !== idx) {
        this._setRaw(this.sourceIdx, 'empty');
      }
      this.sourceIdx = idx;
    }

    if (newState === 'dest') {
      if (this.destIdx !== null && this.destIdx !== idx) {
        this._setRaw(this.destIdx, 'empty');
      }
      this.destIdx = idx;
    }

    this._setRaw(idx, newState);
  }

  _setRaw(idx, newState) {
    this.state[idx] = newState;
    const cell = this.cells[idx];
    if (newState === 'empty') {
      delete cell.dataset.state;
    } else {
      cell.dataset.state = newState;
    }
    cell.textContent = newState === 'source' ? 'W' : newState === 'dest' ? 'D' : '';
  }

  getSource() {
    return this.sourceIdx === null ? null : this.fromIndex(this.sourceIdx);
  }

  getDest() {
    return this.destIdx === null ? null : this.fromIndex(this.destIdx);
  }

  // ── Bulk operations ──────────────────────────────────────────────────────

  /** Clears visited/path coloring but keeps walls, source, dest. */
  clearPath() {
    for (let i = 0; i < this.state.length; i++) {
      if (this.state[i] === 'visited' || this.state[i] === 'path') {
        this._setRaw(i, 'empty');
      }
    }
  }

  /** Wipes everything back to empty, including walls/source/dest. */
  reset() {
    this.sourceIdx = null;
    this.destIdx = null;
    for (let i = 0; i < this.state.length; i++) {
      this._setRaw(i, 'empty');
    }
  }

  /**
   * Randomizes the grid into a "city": scatters wall blocks, then places
   * a source in the left third and a dest in the right third so a path
   * is likely (not guaranteed — algorithms report no-path correctly too).
   */
  generateRandomCity(density = 0.28) {
    this.reset();

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (Math.random() < density) {
          this._setRaw(this.toIndex(r, c), 'wall');
        }
      }
    }

    const srcR = Math.floor(Math.random() * this.rows);
    const srcC = Math.floor(Math.random() * Math.floor(this.cols / 3));
    const dstR = Math.floor(Math.random() * this.rows);
    const dstC = this.cols - 1 - Math.floor(Math.random() * Math.floor(this.cols / 3));

    this.setState(srcR, srcC, 'source');
    this.setState(dstR, dstC, 'dest');
  }
}

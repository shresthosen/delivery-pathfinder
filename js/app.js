/**
 * app.js
 *
 * Wires the DOM controls to the Grid, algorithms, and animation engine.
 * Depends on: grid.js, algorithms.js, animation.js (loaded before this file)
 */

document.addEventListener('DOMContentLoaded', () => {

  // ── Setup ────────────────────────────────────────────────────────────────

  const gridEl = document.getElementById('grid');
  const grid = new Grid(gridEl);

  const ALGORITHMS = {
    dijkstra: dijkstra,
    astar: aStar,
    bfs: bfs,
  };

  const toolButtons = {
    source: document.getElementById('btn-source'),
    dest: document.getElementById('btn-dest'),
    wall: document.getElementById('btn-wall'),
    erase: document.getElementById('btn-erase'),
  };

  const algoSelect = document.getElementById('algo-select');
  const speedSlider = document.getElementById('speed-slider');
  const speedLabel = document.getElementById('speed-label');
  const runBtn = document.getElementById('btn-run');
  const cityBtn = document.getElementById('btn-city');
  const clearBtn = document.getElementById('btn-clear');
  const resetBtn = document.getElementById('btn-reset');

  const statStatus = document.getElementById('stat-status');
  const statPath = document.getElementById('stat-path');
  const statNodes = document.getElementById('stat-nodes');
  const statTime = document.getElementById('stat-time');

  let currentTool = 'wall';
  let isMouseDown = false;
  let cancelAnimation = null; // set while an animation is in flight

  // ── Tool selection ───────────────────────────────────────────────────────

  function setTool(tool) {
    currentTool = tool;
    Object.entries(toolButtons).forEach(([name, btn]) => {
      btn.classList.toggle('active', name === tool);
    });
  }

  toolButtons.source.addEventListener('click', () => setTool('source'));
  toolButtons.dest.addEventListener('click', () => setTool('dest'));
  toolButtons.wall.addEventListener('click', () => setTool('wall'));
  toolButtons.erase.addEventListener('click', () => setTool('erase'));

  setTool('wall'); // default tool

  // ── Grid interaction (click + drag) ──────────────────────────────────────

  function applyToolAt(r, c) {
    const cur = grid.getState(r, c);

    if (currentTool === 'source') {
      grid.setState(r, c, 'source');
    } else if (currentTool === 'dest') {
      grid.setState(r, c, 'dest');
    } else if (currentTool === 'erase') {
      grid.setState(r, c, 'empty');
    } else if (currentTool === 'wall') {
      // Don't paint over the warehouse or delivery point while dragging
      if (cur !== 'source' && cur !== 'dest') {
        grid.setState(r, c, 'wall');
      }
    }
  }

  function cellFromEvent(e) {
    const target = e.target.closest('.cell');
    if (!target) return null;
    return { r: Number(target.dataset.r), c: Number(target.dataset.c) };
  }

  gridEl.addEventListener('mousedown', (e) => {
    const cell = cellFromEvent(e);
    if (!cell) return;
    isMouseDown = true;
    applyToolAt(cell.r, cell.c);
  });

  gridEl.addEventListener('mouseover', (e) => {
    if (!isMouseDown) return;
    // Dragging only makes sense for wall/erase — source/dest are single points
    if (currentTool !== 'wall' && currentTool !== 'erase') return;
    const cell = cellFromEvent(e);
    if (!cell) return;
    applyToolAt(cell.r, cell.c);
  });

  document.addEventListener('mouseup', () => {
    isMouseDown = false;
  });

  gridEl.addEventListener('dragstart', (e) => e.preventDefault());

  // ── Speed slider ─────────────────────────────────────────────────────────

  function updateSpeedLabel() {
    const val = Number(speedSlider.value);
    speedLabel.textContent = SPEED_LABELS[val] ?? 'Faster';
  }

  speedSlider.addEventListener('input', updateSpeedLabel);
  updateSpeedLabel();

  // ── Stats helpers ────────────────────────────────────────────────────────

  function resetStats() {
    statStatus.textContent = 'Ready';
    statPath.textContent = '—';
    statNodes.textContent = '—';
    statTime.textContent = '—';
  }

  // ── Run button ───────────────────────────────────────────────────────────

  function runAlgorithm() {
    const src = grid.getSource();
    const dst = grid.getDest();

    if (!src || !dst) {
      statStatus.textContent = 'Set warehouse & delivery point';
      return;
    }

    // Stop any animation currently in progress and clear old coloring
    if (cancelAnimation) {
      cancelAnimation();
      cancelAnimation = null;
    }
    grid.clearPath();

    const algoFn = ALGORITHMS[algoSelect.value];
    statStatus.textContent = 'Running…';
    statPath.textContent = '—';
    statNodes.textContent = '—';
    statTime.textContent = '—';

    // Run synchronously and time it — the grids here are small enough
    // that this takes well under a millisecond in practice.
    const t0 = performance.now();
    const result = algoFn(grid, src, dst);
    const t1 = performance.now();

    const speed = Number(speedSlider.value);
    runBtn.disabled = true;

    cancelAnimation = animateSearch(grid, result.visited, result.path, speed, () => {
      runBtn.disabled = false;
      cancelAnimation = null;

      const found = result.path.length > 0;
      statStatus.textContent = found ? 'Path found' : 'No path found';
      statPath.textContent = found ? String(result.path.length - 1) : '—';
      statNodes.textContent = String(result.visited.length);
      statTime.textContent = `${(t1 - t0).toFixed(2)}ms`;
    });
  }

  runBtn.addEventListener('click', runAlgorithm);

  // ── Secondary actions ────────────────────────────────────────────────────

  cityBtn.addEventListener('click', () => {
    if (cancelAnimation) { cancelAnimation(); cancelAnimation = null; }
    runBtn.disabled = false;
    grid.generateRandomCity();
    resetStats();
  });

  clearBtn.addEventListener('click', () => {
    if (cancelAnimation) { cancelAnimation(); cancelAnimation = null; }
    runBtn.disabled = false;
    grid.clearPath();
    resetStats();
  });

  resetBtn.addEventListener('click', () => {
    if (cancelAnimation) { cancelAnimation(); cancelAnimation = null; }
    runBtn.disabled = false;
    grid.reset();
    resetStats();
  });

});

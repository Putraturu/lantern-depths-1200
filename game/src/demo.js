import { createGame, tryMove, tick, pathToTarget } from './game.js';
import { mulberry32 } from './rng.js';

function buildScript(seed) {
  // Precompute a deterministic route: start -> nearest key -> ... -> exit.
  // We simulate by planning paths on a throwaway game state.
  const g = createGame(seed);
  const moves = [];
  const targets = [];
  const keyOrder = orderKeys(g);
  for (const k of keyOrder) targets.push({ x: k.x, y: k.y, kind: 'key' });
  targets.push({ x: g.maze.exit.x, y: g.maze.exit.y, kind: 'exit' });

  let cx = g.player.x;
  let cy = g.player.y;
  // local walkable check/grid
  const grid = g.maze.grid;
  function walkable(x, y) { return y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] === 0; }
  for (const t of targets) {
    const seg = bfsPath(grid, { x: cx, y: cy }, t);
    for (const step of seg) {
      const dx = step.x - cx;
      const dy = step.y - cy;
      if (dx === 1 && dy === 0) moves.push('R');
      else if (dx === -1 && dy === 0) moves.push('L');
      else if (dx === 0 && dy === 1) moves.push('D');
      else if (dx === 0 && dy === -1) moves.push('U');
      cx = step.x; cy = step.y;
    }
  }
  return moves;
}

function orderKeys(state) {
  // Greedy nearest-key order from start using BFS distances on grid.
  const grid = state.maze.grid;
  const remaining = state.keys.map(k => ({ x: k.x, y: k.y }));
  const ordered = [];
  let cur = { x: state.player.x, y: state.player.y };
  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const p = bfsPath(grid, cur, remaining[i]);
      const d = p.length;
      if (d < bestDist) { bestDist = d; bestIdx = i; }
    }
    const next = remaining.splice(bestIdx, 1)[0];
    ordered.push(next);
    cur = next;
  }
  return ordered;
}

function bfsPath(grid, from, to) {
  const w = grid[0].length;
  const h = grid.length;
  const prev = Array.from({ length: h }, () => Array(w).fill(null));
  const q = [{ x: from.x, y: from.y }];
  prev[from.y][from.x] = { x: -1, y: -1 };
  for (let i = 0; i < q.length; i++) {
    const cur = q[i];
    if (cur.x === to.x && cur.y === to.y) break;
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    for (const [dx,dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (prev[ny][nx] !== null) continue;
      if (grid[ny][nx] !== 0) continue;
      prev[ny][nx] = { x: cur.x, y: cur.y };
      q.push({ x: nx, y: ny });
    }
  }
  if (prev[to.y][to.x] === null) return [];
  const path = [];
  let cur = { x: to.x, y: to.y };
  while (!(cur.x === from.x && cur.y === from.y)) {
    path.push({ x: cur.x, y: cur.y });
    const p = prev[cur.y][cur.x];
    if (!p || p.x === -1) break;
    cur = p;
  }
  path.reverse();
  return path;
}

function dirFromChar(ch) {
  if (ch === 'U') return { dx: 0, dy: -1 };
  if (ch === 'D') return { dx: 0, dy: 1 };
  if (ch === 'L') return { dx: -1, dy: 0 };
  if (ch === 'R') return { dx: 1, dy: 0 };
  return null;
}

export function planDemo(seed) {
  return buildScript(seed);
}

export function applyDemoState(state, shot, script) {
  // shot 1: title screen. Reveal a small area for a pretty background, then reset to start.
  if (shot <= 1) {
    state.started = true;
    const peek = ['R','R','D','D','R','D','R','R','U','U','R','D','D','L','D','D','R','R'];
    for (const ch of peek) {
      const dir = dirFromChar(ch);
      if (!dir) continue;
      if (state.player.moving) { for (let t = 0; t < 8; t++) tick(state); }
      tryMove(state, dir.dx, dir.dy);
      for (let t = 0; t < 8; t++) tick(state);
    }
    for (let t = 0; t < 10; t++) tick(state);
    state.started = false;
    state.player.x = state.maze.start.x;
    state.player.y = state.maze.start.y;
    state.player.renderX = state.player.x;
    state.player.renderY = state.player.y;
    state.player.moving = false;
    state.player.moveProgress = 0;
    state.camX = state.player.x;
    state.camY = state.player.y;
    state.tickCount = 0;
    state.steps = 0;
    state.keysCollected = 0;
    state.won = false;
    state.winTick = 0;
    state.message = '';
    state.messageTicks = 0;
    for (const k of state.keys) k.taken = false;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const ex = state.player.x + dx, ey = state.player.y + dy;
      if (ey >= 0 && ey < state.explored.length && ex >= 0 && ex < state.explored[0].length) state.explored[ey][ex] = true;
    }
    return state;
  }

  state.started = true;
  const total = script.length;
  let moveTarget = 0;
  if (shot === 2) moveTarget = Math.floor(total * 0.30);
  else if (shot === 3) moveTarget = Math.floor(total * 0.72);
  else if (shot === 4) moveTarget = Math.max(0, total - 1);
  else moveTarget = Math.min(total, shot * 10);

  let moveIndex = 0;
  let guard = 0;
  while (moveIndex < moveTarget && guard < 300000) {
    guard++;
    const ch = script[moveIndex];
    const dir = dirFromChar(ch);
    if (!dir) { moveIndex++; continue; }
    if (state.player.moving) { tick(state); continue; }
    const nx = state.player.x + dir.dx;
    const ny = state.player.y + dir.dy;
    const ex = state.maze.exit;
    if (nx === ex.x && ny === ex.y && state.keysCollected < 3) { tick(state); moveIndex++; continue; }
    if (shot === 4 && nx === ex.x && ny === ex.y && state.keysCollected >= 3) break;
    const moved = tryMove(state, dir.dx, dir.dy);
    for (let t = 0; t < 8; t++) tick(state);
    if (moved) moveIndex++; else { moveIndex++; tick(state); }
  }
  for (let t = 0; t < 40; t++) tick(state);

  if (shot === 3) state.minimapZoom = 2;
  if (shot === 4) {
    state.minimapZoom = 2;
    const ex = state.maze.exit;
    if (!state.won) {
      while (moveIndex < script.length && !state.won && guard < 500000) {
        guard++;
        const ch = script[moveIndex];
        const dir = dirFromChar(ch);
        if (!dir) { moveIndex++; continue; }
        if (state.player.moving) { tick(state); continue; }
        const nx = state.player.x + dir.dx;
        const ny = state.player.y + dir.dy;
        if (nx === ex.x && ny === ex.y) break;
        const moved = tryMove(state, dir.dx, dir.dy);
        for (let t = 0; t < 8; t++) tick(state);
        if (moved) moveIndex++; else { moveIndex++; tick(state); }
      }
      for (let t = 0; t < 20; t++) tick(state);
      state.message = 'All keys found! The exit is open.';
      state.messageTicks = 9999;
    }
  }
  return state;
}

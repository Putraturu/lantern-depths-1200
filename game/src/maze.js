import { mulberry32, randInt, shuffle } from './rng.js';

const WALL = 1;
const FLOOR = 0;

function key(x, y) {
  return `${x},${y}`;
}

export function generateMaze(seed, cellW = 33, cellH = 33) {
  const rng = mulberry32(seed ^ 0xa5c3b1d);
  const w = cellW * 2 + 1;
  const h = cellH * 2 + 1;
  const grid = Array.from({ length: h }, () => Array(w).fill(WALL));

  function carve(x, y) {
    grid[y][x] = FLOOR;
  }
  function inBounds(cx, cy) {
    return cx > 0 && cy > 0 && cx < cellW - 0 && cy < cellH - 0;
  }

  const stack = [{ cx: 0, cy: 0 }];
  const seen = new Set([key(0, 0)]);
  carve(1, 1);
  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const neighbors = [];
    for (const d of dirs) {
      const nx = cur.cx + d.dx;
      const ny = cur.cy + d.dy;
      if (nx >= 0 && ny >= 0 && nx < cellW && ny < cellH && !seen.has(key(nx, ny))) {
        neighbors.push({ cx: nx, cy: ny, dx: d.dx, dy: d.dy });
      }
    }
    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }
    const n = neighbors[Math.floor(rng() * neighbors.length)];
    const wx = cur.cx * 2 + 1 + n.dx;
    const wy = cur.cy * 2 + 1 + n.dy;
    const nxp = n.cx * 2 + 1;
    const nyp = n.cy * 2 + 1;
    carve(wx, wy);
    carve(nxp, nyp);
    seen.add(key(n.cx, n.cy));
    stack.push({ cx: n.cx, cy: n.cy });
  }

  // carve a few rooms
  const rooms = [];
  const roomCount = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < roomCount; i++) {
    const rw = 3 + Math.floor(rng() * 3) * 2;
    const rh = 3 + Math.floor(rng() * 2) * 2;
    const rx = 1 + Math.floor(rng() * ((w - rw - 2) / 2)) * 2;
    const ry = 1 + Math.floor(rng() * ((h - rh - 2) / 2)) * 2;
    for (let y = ry; y < ry + rh && y < h - 1; y++) {
      for (let x = rx; x < rx + rw && x < w - 1; x++) {
        grid[y][x] = FLOOR;
      }
    }
    rooms.push({ x: rx, y: ry, w: rw, h: rh });
  }

  // braid loops: remove some dead-end walls to make exploration nicer
  let braid = 0;
  const targetBraid = Math.floor(cellW * cellH * 0.08);
  for (let y = 2; y < h - 2 && braid < targetBraid; y++) {
    for (let x = 2; x < w - 2 && braid < targetBraid; x++) {
      if (grid[y][x] !== WALL) continue;
      const horiz = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR && grid[y - 1][x] === WALL && grid[y + 1][x] === WALL;
      const vert = grid[y - 1][x] === FLOOR && grid[y + 1][x] === FLOOR && grid[y][x - 1] === WALL && grid[y][x + 1] === WALL;
      if ((horiz || vert) && rng() < 0.22) {
        grid[y][x] = FLOOR;
        braid++;
      }
    }
  }

  const start = { x: 1, y: 1 };
  const exit = findExit(grid, start, rng);
  const keySpots = placeKeys(grid, start, exit, rng, 3);

  return { grid, w, h, start, exit, keys: keySpots, seed, cellW, cellH };
}

function neighborsFloor(grid, x, y) {
  const out = [];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [dx, dy] of dirs) {
    const nx = x + dx;
    const ny = y + dy;
    if (ny >= 0 && ny < grid.length && nx >= 0 && nx < grid[0].length && grid[ny][nx] === FLOOR) {
      out.push({ x: nx, y: ny });
    }
  }
  return out;
}

export function bfsDistances(grid, from) {
  const dist = Array.from({ length: grid.length }, () => Array(grid[0].length).fill(-1));
  const q = [from];
  dist[from.y][from.x] = 0;
  for (let i = 0; i < q.length; i++) {
    const cur = q[i];
    const d = dist[cur.y][cur.x];
    for (const n of neighborsFloor(grid, cur.x, cur.y)) {
      if (dist[n.y][n.x] !== -1) continue;
      dist[n.y][n.x] = d + 1;
      q.push(n);
    }
  }
  return dist;
}

function findExit(grid, start, rng) {
  const dist = bfsDistances(grid, start);
  let best = [];
  let bestD = -1;
  for (let y = 1; y < grid.length - 1; y++) {
    for (let x = 1; x < grid[0].length - 1; x++) {
      const d = dist[y][x];
      if (d < 0) continue;
      if (d > bestD) {
        bestD = d;
        best = [{ x, y, d }];
      } else if (d === bestD) {
        best.push({ x, y, d });
      }
    }
  }
  // pick among farthest, prefer bottom-right-ish for visual clarity
  best.sort((a, b) => (b.x + b.y) - (a.x + a.y) || b.d - a.d);
  const pool = best.slice(0, Math.max(1, Math.floor(best.length * 0.25)));
  return pool[Math.floor(rng() * pool.length)] || { x: grid[0].length - 2, y: grid.length - 2 };
}

function placeKeys(grid, start, exit, rng, count) {
  const fromStart = bfsDistances(grid, start);
  const fromExit = bfsDistances(grid, exit);
  const candidates = [];
  for (let y = 1; y < grid.length - 1; y++) {
    for (let x = 1; x < grid[0].length - 1; x++) {
      if (grid[y][x] !== FLOOR) continue;
      const ds = fromStart[y][x];
      const de = fromExit[y][x];
      if (ds < 18 || de < 10) continue;
      if ((x === start.x && y === start.y) || (x === exit.x && y === exit.y)) continue;
      candidates.push({ x, y, score: ds + de * 0.6 + (x + y) * 0.01 });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const chosen = [];
  const minDist = 10;
  for (const c of candidates) {
    if (chosen.length >= count) break;
    let ok = true;
    for (const p of chosen) {
      const d = Math.abs(p.x - c.x) + Math.abs(p.y - c.y);
      if (d < minDist) { ok = false; break; }
    }
    if (ok) chosen.push({ x: c.x, y: c.y });
  }
  // fallback fill
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (!chosen.some(p => p.x === c.x && p.y === c.y)) chosen.push({ x: c.x, y: c.y });
  }
  return chosen.slice(0, count);
}

export function isWalkable(grid, x, y) {
  if (y < 0 || y >= grid.length || x < 0 || x >= grid[0].length) return false;
  return grid[y][x] === FLOOR;
}

export { WALL, FLOOR };

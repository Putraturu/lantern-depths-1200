import { generateMaze, isWalkable, bfsDistances } from './maze.js';
import { mulberry32 } from './rng.js';

export function createGame(seed) {
  const maze = generateMaze(seed);
  const player = {
    x: maze.start.x,
    y: maze.start.y,
    renderX: maze.start.x,
    renderY: maze.start.y,
    moving: false,
    moveFromX: maze.start.x,
    moveFromY: maze.start.y,
    moveToX: maze.start.x,
    moveToY: maze.start.y,
    moveProgress: 0,
    moveDuration: 7, // ticks
  };
  const keys = maze.keys.map((k, i) => ({ x: k.x, y: k.y, id: i, taken: false }));
  const explored = Array.from({ length: maze.h }, () => Array(maze.w).fill(false));
  revealAround(explored, player.x, player.y, 5);

  return {
    seed,
    maze,
    player,
    keys,
    keysCollected: 0,
    explored,
    won: false,
    winTick: 0,
    started: false,
    tickCount: 0,
    steps: 0,
    message: '',
    messageTicks: 0,
    minimapZoom: 1,
    // for smooth camera
    camX: player.x,
    camY: player.y,
  };
}

export function revealAround(explored, cx, cy, radius) {
  const r2 = radius * radius;
  for (let y = cy - radius - 1; y <= cy + radius + 1; y++) {
    if (y < 0 || y >= explored.length) continue;
    for (let x = cx - radius - 1; x <= cx + radius + 1; x++) {
      if (x < 0 || x >= explored[0].length) continue;
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) explored[y][x] = true;
    }
  }
}

export function tryMove(state, dx, dy) {
  if (state.won) return false;
  const p = state.player;
  if (p.moving) return false;
  const nx = p.x + dx;
  const ny = p.y + dy;
  if (!isWalkable(state.maze.grid, nx, ny)) return false;
  p.moving = true;
  p.moveFromX = p.x;
  p.moveFromY = p.y;
  p.moveToX = nx;
  p.moveToY = ny;
  p.moveProgress = 0;
  p.x = nx;
  p.y = ny;
  state.steps += 1;
  return true;
}

export function tick(state) {
  if (!state.started || state.won) {
    // still update camera/render easing for nice idle feel
    easePlayer(state);
    easeCamera(state);
    return;
  }
  state.tickCount += 1;
  const p = state.player;
  if (p.moving) {
    p.moveProgress += 1;
    const t = Math.min(1, p.moveProgress / p.moveDuration);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    p.renderX = p.moveFromX + (p.moveToX - p.moveFromX) * ease;
    p.renderY = p.moveFromY + (p.moveToY - p.moveFromY) * ease;
    if (t >= 1) {
      p.moving = false;
      p.renderX = p.moveToX;
      p.renderY = p.moveToY;
      onEnterTile(state, p.x, p.y);
    }
  } else {
    p.renderX = p.x;
    p.renderY = p.y;
  }

  revealAround(state.explored, p.x, p.y, 5);
  easeCamera(state);

  if (state.messageTicks > 0) state.messageTicks -= 1;
  if (state.messageTicks === 0) state.message = '';
}

function easePlayer(state) {
  const p = state.player;
  p.renderX += (p.x - p.renderX) * 0.2;
  p.renderY += (p.y - p.renderY) * 0.2;
}

function easeCamera(state) {
  const p = state.player;
  state.camX += (p.renderX - state.camX) * 0.18;
  state.camY += (p.renderY - state.camY) * 0.18;
}

function onEnterTile(state, x, y) {
  // key pickup
  for (const k of state.keys) {
    if (!k.taken && k.x === x && k.y === y) {
      k.taken = true;
      state.keysCollected += 1;
      state.message = state.keysCollected >= 3 ? 'All keys found! The exit is open.' : `Key found (${state.keysCollected}/3)`;
      state.messageTicks = 120;
    }
  }
  // exit
  const ex = state.maze.exit;
  if (x === ex.x && y === ex.y) {
    if (state.keysCollected >= 3) {
      state.won = true;
      state.winTick = state.tickCount;
      state.message = 'You escaped the Lantern Depths!';
      state.messageTicks = 9999;
    } else {
      const need = 3 - state.keysCollected;
      state.message = `The exit is sealed. ${need} more key${need === 1 ? '' : 's'} needed.`;
      state.messageTicks = 120;
    }
  }
}

export function toggleMinimapZoom(state) {
  state.minimapZoom = state.minimapZoom === 1 ? 2 : state.minimapZoom === 2 ? 3 : 1;
}

export function formatTime(ticks) {
  const totalSeconds = Math.floor(ticks / 60);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  const ms = Math.floor((ticks % 60) * 100 / 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}

export function pathToTarget(state, targetX, targetY) {
  // BFS path for click-to-peek/move assist is not required, but useful for demo
  const grid = state.maze.grid;
  if (!isWalkable(grid, targetX, targetY)) return [];
  const w = grid[0].length;
  const h = grid.length;
  const prev = Array.from({ length: h }, () => Array(w).fill(null));
  const q = [{ x: state.player.x, y: state.player.y }];
  prev[state.player.y][state.player.x] = { x: -1, y: -1 };
  for (let i = 0; i < q.length; i++) {
    const cur = q[i];
    if (cur.x === targetX && cur.y === targetY) break;
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    for (const [dx,dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (prev[ny][nx] !== null) continue;
      if (!isWalkable(grid, nx, ny)) continue;
      prev[ny][nx] = { x: cur.x, y: cur.y };
      q.push({ x: nx, y: ny });
    }
  }
  if (prev[targetY][targetX] === null) return [];
  const path = [];
  let cur = { x: targetX, y: targetY };
  while (!(cur.x === state.player.x && cur.y === state.player.y)) {
    path.push({ x: cur.x, y: cur.y });
    const p = prev[cur.y][cur.x];
    if (!p || p.x === -1) break;
    cur = p;
  }
  path.reverse();
  return path;
}

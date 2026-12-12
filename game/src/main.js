import { createGame, tryMove, tick, toggleMinimapZoom, pathToTarget } from './game.js';
import { createRenderer } from './render.js';
import { drawHUD, drawOverlay } from './hud.js';
import { createInput } from './input.js';
import { planDemo, applyDemoState } from './demo.js';

function parseParams() {
  const p = new URLSearchParams(window.location.search);
  const seedRaw = p.get('seed');
  const shotRaw = p.get('shot');
  const seed = seedRaw !== null && seedRaw !== '' ? (Number.isFinite(Number(seedRaw)) ? (Number(seedRaw) >>> 0) : hashString(seedRaw)) : null;
  const shot = shotRaw !== null ? Math.max(1, Math.min(20, parseInt(shotRaw, 10) || 1)) : null;
  return { seed, shot };
}

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = createInput();

const params = parseParams();
let seedCounter = params.seed !== null ? (params.seed >>> 0) : 7;
let state = createGame(seedCounter);
let demoScript = null;
let demoMode = params.shot !== null;
let autoPath = [];
let lastLayout = null;

function newGame(newSeed) {
  seedCounter = newSeed >>> 0;
  state = createGame(seedCounter);
  demoScript = planDemo(seedCounter);
  autoPath = [];
}

demoScript = planDemo(seedCounter);

if (demoMode) {
  state = createGame(seedCounter);
  demoScript = planDemo(seedCounter);
  state = applyDemoState(state, params.shot, demoScript);
  if (params.shot === 1) {
    state.started = false;
  } else {
    state.started = true;
  }
} else {
  state.started = false;
}

input.onToggleMinimap(() => { toggleMinimapZoom(state); });
input.onRestart(() => {
  if (demoMode) return;
  newGame((seedCounter + 1) >>> 0);
  state.started = true;
});
input.onEnter(() => {
  if (demoMode) return;
  if (!state.started) {
    state.started = true;
  } else if (state.won) {
    newGame((seedCounter + 1) >>> 0);
    state.started = true;
  }
});
input.onClickCell((tx, ty, meta) => {
  if (demoMode) return;
  if (!state.started) { state.started = true; return; }
  if (state.won) return;
  let targetX = tx;
  let targetY = ty;
  if (meta && meta.mode !== 'world') {
    // minimap click -> map to world coords
    targetX = tx + (meta.originX || 0);
    targetY = ty + (meta.originY || 0);
  }
  // clamp
  targetX = Math.max(0, Math.min(state.maze.w - 1, targetX));
  targetY = Math.max(0, Math.min(state.maze.h - 1, targetY));
  const path = pathToTarget(state, targetX, targetY);
  if (path.length > 0) {
    autoPath = path.slice(0, 120); // cap to avoid long auto walks
  }
});

input.bindMinimapClick(canvas, () => lastLayout);

let acc = 0;
let last = 0;
const STEP = 1000 / 60;

function frame(ts) {
  if (!last) last = ts;
  const delta = Math.min(100, ts - last);
  last = ts;
  acc += delta;

  if (!demoMode) {
    // handle held movement / autoPath by stepping simulation at fixed rate
    while (acc >= STEP) {
      acc -= STEP;
      stepOnce();
    }
  } else {
    // In demo mode, keep ticking lightly for ambient animation (pulse) but deterministically.
    // Use a fixed number of ticks based on rAF is not deterministic, so don't advance on rAF.
    // We already baked state; just draw.
  }

  lastLayout = renderer.drawFrame(state);
  drawHUD(canvas.getContext('2d'), state, renderer.W, renderer.H);
  drawOverlay(canvas.getContext('2d'), state, renderer.W, renderer.H);
  requestAnimationFrame(frame);
}

function stepOnce() {
  if (state.started && !state.won) {
    if (!state.player.moving) {
      let dir = null;
      if (autoPath.length > 0) {
        const next = autoPath[0];
        const dx = next.x - state.player.x;
        const dy = next.y - state.player.y;
        if ((Math.abs(dx) + Math.abs(dy)) === 1) {
          dir = { dx, dy };
          autoPath.shift();
        } else {
          autoPath = [];
        }
      }
      if (!dir) {
        dir = input.consumeDirection();
        if (dir) autoPath = [];
      }
      if (dir) tryMove(state, dir.dx, dir.dy);
    }
  }
  tick(state);
}

requestAnimationFrame(frame);

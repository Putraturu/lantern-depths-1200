import { formatTime } from './game.js';
import { roundRect } from './render.js';

export function drawHUD(ctx, state, W, H) {
  // right panel stats
  const x = 730;
  const y = 330;
  ctx.save();
  roundRect(ctx, x - 6, y - 10, 222, 170, 8);
  ctx.fillStyle = '#0b1128';
  ctx.fill();
  ctx.strokeStyle = '#3a4475';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#d8c48a';
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.fillText('RUN STATUS', x, y + 8);

  ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#b9c4ea';
  const lines = [
    `Time: ${formatTime(state.tickCount)}`,
    `Steps: ${state.steps}`,
    `Keys: ${state.keysCollected}/3`,
    `Seed: ${state.seed}`,
  ];
  lines.forEach((line, i) => {
    ctx.fillStyle = i === 2 && state.keysCollected >= 3 ? '#8dffbf' : '#c8d2f0';
    ctx.fillText(line, x, y + 38 + i * 26);
  });

  // key icons
  for (let i = 0; i < 3; i++) {
    const got = i < state.keysCollected;
    ctx.fillStyle = got ? '#ffcf5e' : '#3a4163';
    ctx.strokeStyle = got ? '#ffe79a' : '#555d85';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x + 130 + i * 24, y + 86, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // controls panel
  const cy = 520;
  ctx.save();
  roundRect(ctx, x - 6, cy - 10, 222, 100, 8);
  ctx.fillStyle = '#0b1128';
  ctx.fill();
  ctx.strokeStyle = '#3a4475';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#d8c48a';
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.fillText('CONTROLS', x, cy + 8);
  ctx.font = '12px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#aeb9df';
  const controls = ['Move: WASD / Arrow Keys', 'Minimap zoom: M', 'Restart: R (new seed)', 'Click minimap to peek'];
  controls.forEach((line, i) => ctx.fillText(line, x, cy + 30 + i * 17));
  ctx.restore();

  // message toast
  if (state.message) {
    ctx.save();
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    const tw = ctx.measureText(state.message).width;
    const bx = (W - tw) / 2 - 18;
    const by = H - 54;
    roundRect(ctx, bx, by, tw + 36, 34, 8);
    ctx.fillStyle = 'rgba(15,20,45,0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,120,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffe7b0';
    ctx.fillText(state.message, bx + 18, by + 22);
    ctx.restore();
  }

  // bottom seed/timer small line for screenshots
  ctx.save();
  ctx.font = '11px "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(180,190,220,0.55)';
  ctx.fillText(`seed ${state.seed}  |  ${formatTime(state.tickCount)}  |  keys ${state.keysCollected}/3`, 22, H - 10);
  ctx.restore();
}

export function drawOverlay(ctx, state, W, H) {
  if (state.started && !state.won) return;
  ctx.save();
  ctx.fillStyle = state.won ? 'rgba(5,10,20,0.55)' : 'rgba(5,8,18,0.62)';
  ctx.fillRect(0, 0, W, H);

  const boxW = state.won ? 560 : 620;
  const boxH = state.won ? 300 : 320;
  const bx = (W - boxW) / 2;
  const by = (H - boxH) / 2;
  roundRect(ctx, bx, by, boxW, boxH, 14);
  ctx.fillStyle = 'rgba(14,20,45,0.94)';
  ctx.fill();
  ctx.strokeStyle = state.won ? '#7dffbf' : '#ffcc72';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  if (!state.started) {
    ctx.fillStyle = '#ffcf72';
    ctx.font = 'bold 52px Georgia, "Times New Roman", serif';
    centerText(ctx, 'LANTERN DEPTHS', W, by + 78);
    ctx.fillStyle = '#c7d3f7';
    ctx.font = '18px "Trebuchet MS", sans-serif';
    centerText(ctx, 'A dark maze. A fading light. Three keys to freedom.', W, by + 125);
    ctx.font = '15px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#aebbe8';
    centerText(ctx, 'Wander the procedurally carved depths, collect all 3 keys,', W, by + 170);
    centerText(ctx, 'and find the glowing exit portal before the dark closes in.', W, by + 194);
    ctx.fillStyle = '#ffe6a8';
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    centerText(ctx, 'Press Enter to begin', W, by + 248);
    ctx.fillStyle = '#8f9bc6';
    ctx.font = '13px "Trebuchet MS", sans-serif';
    centerText(ctx, `Seed ${state.seed}  ·  WASD/Arrows move  ·  M minimap  ·  R new maze`, W, by + 286);
  } else if (state.won) {
    ctx.fillStyle = '#8dffbf';
    ctx.font = 'bold 48px Georgia, "Times New Roman", serif';
    centerText(ctx, 'ESCAPED!', W, by + 74);
    ctx.fillStyle = '#d8e6ff';
    ctx.font = '18px "Trebuchet MS", sans-serif';
    centerText(ctx, 'You carried the lantern through the depths.', W, by + 120);
    ctx.font = '20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffe6a8';
    centerText(ctx, `Time: ${formatTime(state.winTick || state.tickCount)}`, W, by + 172);
    centerText(ctx, `Steps: ${state.steps}    Keys: ${state.keysCollected}/3    Seed: ${state.seed}`, W, by + 206);
    ctx.fillStyle = '#b7f7d8';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    centerText(ctx, 'Press R for a new maze', W, by + 258);
  }
  ctx.restore();
}

function centerText(ctx, text, W, y) {
  const tw = ctx.measureText(text).width;
  ctx.fillText(text, (W - tw) / 2, y);
}

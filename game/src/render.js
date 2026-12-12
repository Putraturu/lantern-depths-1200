import { FLOOR } from './maze.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const main = { x: 20, y: 70, w: 680, h: 540, tile: 20 };
  const minimapBase = { x: 730, y: 90, w: 210, h: 210 };

  function layout(state) {
    const tile = main.tile;
    const viewTilesW = Math.floor(main.w / tile);
    const viewTilesH = Math.floor(main.h / tile);
    let originX = Math.floor(state.camX - viewTilesW / 2);
    let originY = Math.floor(state.camY - viewTilesH / 2);
    originX = Math.max(0, Math.min(state.maze.w - viewTilesW, originX));
    originY = Math.max(0, Math.min(state.maze.h - viewTilesH, originY));

    const zoom = state.minimapZoom;
    const mmCell = 3 * zoom;
    const mmW = Math.min(minimapBase.w, state.maze.w * mmCell);
    const mmH = Math.min(minimapBase.h, state.maze.h * mmCell);
    // center minimap around player when zoomed
    let mmOriginX = 0;
    let mmOriginY = 0;
    const mmTilesW = Math.floor(mmW / mmCell);
    const mmTilesH = Math.floor(mmH / mmCell);
    if (zoom > 1) {
      mmOriginX = Math.max(0, Math.min(state.maze.w - mmTilesW, Math.floor(state.player.x - mmTilesW / 2)));
      mmOriginY = Math.max(0, Math.min(state.maze.h - mmTilesH, Math.floor(state.player.y - mmTilesH / 2)));
    }

    return {
      main: { ...main, tile, originX, originY, viewTilesW, viewTilesH },
      minimap: { x: minimapBase.x, y: minimapBase.y, w: mmW, h: mmH, cell: mmCell, originX: mmOriginX, originY: mmOriginY, tilesW: mmTilesW, tilesH: mmTilesH },
    };
  }

  function clear() {
    ctx.clearRect(0, 0, W, H);
    // background
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a1024');
    g.addColorStop(1, '#070b18');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawFrame(state) {
    const l = layout(state);
    clear();
    drawMain(state, l.main);
    drawMinimap(state, l.minimap);
    drawHudFrame(state);
    drawVignette();
    return l;
  }

  function tileColor(x, y, grid) {
    if (grid[y][x] !== FLOOR) {
      // wall variation
      const v = (x * 17 + y * 31) % 7;
      return v < 2 ? '#1a2347' : v < 5 ? '#151d3d' : '#202a55';
    }
    const v = (x * 13 + y * 29) % 10;
    return v < 3 ? '#2a2640' : v < 7 ? '#24213a' : '#302b46';
  }

  function drawMain(state, m) {
    const { grid } = state.maze;
    // panel
    ctx.save();
    roundRect(ctx, m.x - 6, m.y - 6, m.w + 12, m.h + 12, 10);
    ctx.fillStyle = '#0b1128';
    ctx.fill();
    ctx.strokeStyle = '#3a4475';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.rect(m.x, m.y, m.w, m.h);
    ctx.clip();

    // floor/wall tiles
    for (let ty = 0; ty < m.viewTilesH; ty++) {
      for (let tx = 0; tx < m.viewTilesW; tx++) {
        const gx = m.originX + tx;
        const gy = m.originY + ty;
        if (gy < 0 || gy >= grid.length || gx < 0 || gx >= grid[0].length) continue;
        const px = m.x + tx * m.tile;
        const py = m.y + ty * m.tile;
        ctx.fillStyle = tileColor(gx, gy, grid);
        ctx.fillRect(px, py, m.tile, m.tile);
        // wall top highlight
        if (grid[gy][gx] !== FLOOR) {
          ctx.fillStyle = 'rgba(90,110,180,0.18)';
          ctx.fillRect(px, py, m.tile, 2);
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(px, py + m.tile - 2, m.tile, 2);
        } else {
          // floor specks
          if (((gx * 7 + gy * 11) % 17) === 0) {
            ctx.fillStyle = 'rgba(255,220,150,0.06)';
            ctx.fillRect(px + 8, py + 8, 2, 2);
          }
        }
      }
    }

    // exit portal
    drawExit(state, m);

    // keys
    for (const k of state.keys) {
      if (k.taken) continue;
      if (!visibleInMain(m, k.x, k.y)) continue;
      drawKey(m, k.x, k.y, state.tickCount);
    }

    // player
    drawPlayer(state, m);

    // lantern fog overlay
    drawLantern(state, m);

    ctx.restore();
  }

  function visibleInMain(m, x, y) {
    return x >= m.originX && x < m.originX + m.viewTilesW && y >= m.originY && y < m.originY + m.viewTilesH;
  }

  function worldToMain(m, x, y) {
    return { x: m.x + (x - m.originX) * m.tile, y: m.y + (y - m.originY) * m.tile };
  }

  function drawExit(state, m) {
    const ex = state.maze.exit;
    if (!visibleInMain(m, ex.x, ex.y)) return;
    const p = worldToMain(m, ex.x, ex.y);
    const cx = p.x + m.tile / 2;
    const cy = p.y + m.tile / 2;
    const pulse = 0.6 + 0.4 * Math.sin(state.tickCount * 0.08);
    const open = state.keysCollected >= 3;

    const r = m.tile * (0.9 + pulse * 0.2);
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 2.2);
    if (open) {
      g.addColorStop(0, 'rgba(180,255,220,0.95)');
      g.addColorStop(0.3, 'rgba(80,255,180,0.55)');
      g.addColorStop(1, 'rgba(20,120,80,0)');
    } else {
      g.addColorStop(0, 'rgba(170,210,255,0.9)');
      g.addColorStop(0.3, 'rgba(90,140,255,0.45)');
      g.addColorStop(1, 'rgba(20,40,120,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(p.x - m.tile, p.y - m.tile, m.tile * 3, m.tile * 3);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.tickCount * 0.02);
    ctx.strokeStyle = open ? 'rgba(160,255,210,0.9)' : 'rgba(150,190,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i;
      ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
      ctx.lineTo(Math.cos(a) * (m.tile * 0.45), Math.sin(a) * (m.tile * 0.45));
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, m.tile * 0.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, m.tile * 0.16 + pulse * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = open ? '#bfffe0' : '#b8d4ff';
    ctx.fill();
    ctx.restore();
  }

  function drawKey(m, x, y, tick) {
    const p = worldToMain(m, x, y);
    const cx = p.x + m.tile / 2;
    const cy = p.y + m.tile / 2 + Math.sin(tick * 0.08 + x * 0.5) * 2;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 18);
    glow.addColorStop(0, 'rgba(255,235,150,0.95)');
    glow.addColorStop(0.4, 'rgba(255,190,60,0.35)');
    glow.addColorStop(1, 'rgba(255,150,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 18, cy - 18, 36, 36);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = '#ffd86a';
    ctx.lineWidth = 2;
    ctx.fillStyle = '#ffcc4d';
    ctx.beginPath();
    ctx.arc(-3, -2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1, 0);
    ctx.lineTo(9, 6);
    ctx.lineTo(9, 9);
    ctx.lineTo(6, 9);
    ctx.lineTo(6, 7);
    ctx.lineTo(4, 7);
    ctx.lineTo(-1, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer(state, m) {
    const p = state.player;
    const pos = worldToMain(m, p.renderX, p.renderY);
    const cx = pos.x + m.tile / 2;
    const cy = pos.y + m.tile / 2;

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 7, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // cloak
    ctx.fillStyle = '#7aa7ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 6, cy + 6);
    ctx.lineTo(cx, cy + 4);
    ctx.lineTo(cx - 6, cy + 6);
    ctx.closePath();
    ctx.fill();

    // head
    ctx.fillStyle = '#f6ddb0';
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 4, 0, Math.PI * 2);
    ctx.fill();

    // lantern in hand
    const bob = Math.sin(state.tickCount * 0.12) * 1.5;
    ctx.strokeStyle = '#8b6a3a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + 5, cy - 1);
    ctx.lineTo(cx + 8, cy + 3 + bob);
    ctx.stroke();
    ctx.fillStyle = '#ffcf6a';
    ctx.fillRect(cx + 6.5, cy + 2 + bob, 4, 5);
    ctx.strokeStyle = '#d9a84a';
    ctx.strokeRect(cx + 6.5, cy + 2 + bob, 4, 5);
    const lg = ctx.createRadialGradient(cx + 8.5, cy + 4.5 + bob, 0.5, cx + 8.5, cy + 4.5 + bob, 8);
    lg.addColorStop(0, 'rgba(255,240,180,0.9)');
    lg.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(cx - 2, cy - 6 + bob, 20, 20);
  }

  function drawLantern(state, m) {
    const p = state.player;
    const pos = worldToMain(m, p.renderX, p.renderY);
    const cx = pos.x + m.tile / 2;
    const cy = pos.y + m.tile / 2;
    const radius = m.tile * 4.8;
    const outer = m.tile * 8.5;

    // darkness mask with radial light hole
    const g = ctx.createRadialGradient(cx, cy, radius * 0.35, cx, cy, outer);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.35, 'rgba(10,8,20,0.08)');
    g.addColorStop(0.6, 'rgba(5,6,16,0.55)');
    g.addColorStop(1, 'rgba(2,3,10,0.93)');
    ctx.fillStyle = g;
    ctx.fillRect(m.x, m.y, m.w, m.h);

    // warm glow tint
    const warm = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
    warm.addColorStop(0, 'rgba(255,210,120,0.18)');
    warm.addColorStop(0.5, 'rgba(255,170,70,0.08)');
    warm.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(m.x, m.y, m.w, m.h);

    // mark explored but not currently lit as faint memory (darken un-explored more)
    // We do a second pass: un-explored tiles get almost black overlay.
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    for (let ty = 0; ty < m.viewTilesH; ty++) {
      for (let tx = 0; tx < m.viewTilesW; tx++) {
        const gx = m.originX + tx;
        const gy = m.originY + ty;
        if (gy < 0 || gy >= state.explored.length || gx < 0 || gx >= state.explored[0].length) continue;
        if (state.explored[gy][gx]) continue;
        const px = m.x + tx * m.tile;
        const py = m.y + ty * m.tile;
        ctx.fillStyle = 'rgba(1,2,8,0.82)';
        ctx.fillRect(px, py, m.tile, m.tile);
      }
    }
    ctx.restore();
  }

  function drawMinimap(state, mm) {
    ctx.save();
    roundRect(ctx, mm.x - 6, mm.y - 26, mm.w + 12, mm.h + 36, 8);
    ctx.fillStyle = '#0b1128';
    ctx.fill();
    ctx.strokeStyle = '#3a4475';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#d8c48a';
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText('MAP (M to zoom)', mm.x, mm.y - 8);

    ctx.beginPath();
    ctx.rect(mm.x, mm.y, mm.w, mm.h);
    ctx.clip();
    ctx.fillStyle = '#0a0f22';
    ctx.fillRect(mm.x, mm.y, mm.w, mm.h);

    const grid = state.maze.grid;
    for (let y = 0; y < mm.tilesH; y++) {
      for (let x = 0; x < mm.tilesW; x++) {
        const gx = mm.originX + x;
        const gy = mm.originY + y;
        if (gy < 0 || gy >= grid.length || gx < 0 || gx >= grid[0].length) continue;
        if (!state.explored[gy][gx]) continue;
        const px = mm.x + x * mm.cell;
        const py = mm.y + y * mm.cell;
        ctx.fillStyle = grid[gy][gx] === FLOOR ? '#5a5f82' : '#1d2548';
        ctx.fillRect(px, py, mm.cell, mm.cell);
      }
    }

    // exit marker on minimap if explored
    const ex = state.maze.exit;
    if (state.explored[ex.y] && state.explored[ex.y][ex.x]) {
      drawMiniMarker(mm, ex.x, ex.y, state.keysCollected >= 3 ? '#7dffbf' : '#8fb7ff');
    }
    // keys
    for (const k of state.keys) {
      if (k.taken) continue;
      if (state.explored[k.y] && state.explored[k.y][k.x]) {
        drawMiniMarker(mm, k.x, k.y, '#ffd86a');
      }
    }

    // player marker
    drawMiniMarker(mm, state.player.x, state.player.y, '#ffb45a', true);

    // viewport rectangle
    const main = layout(state).main;
    const vx = mm.x + (main.originX - mm.originX) * mm.cell;
    const vy = mm.y + (main.originY - mm.originY) * mm.cell;
    ctx.strokeStyle = 'rgba(255,220,140,0.75)';
    ctx.lineWidth = 1;
    ctx.strokeRect(vx, vy, main.viewTilesW * mm.cell, main.viewTilesH * mm.cell);

    ctx.restore();
  }

  function drawMiniMarker(mm, gx, gy, color, filled) {
    if (gx < mm.originX || gy < mm.originY || gx >= mm.originX + mm.tilesW || gy >= mm.originY + mm.tilesH) return;
    const px = mm.x + (gx - mm.originX) * mm.cell + mm.cell / 2;
    const py = mm.y + (gy - mm.originY) * mm.cell + mm.cell / 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.8, mm.cell * 0.6), 0, Math.PI * 2);
    if (filled) ctx.fill();
    else { ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function drawHudFrame(state) {
    // title
    ctx.fillStyle = '#f2d9a6';
    ctx.font = 'bold 28px "Trebuchet MS", Georgia, serif';
    ctx.fillText('LANTERN DEPTHS', 20, 40);
    ctx.font = '13px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#9aa6d0';
    ctx.fillText('Find 3 keys. Unlock the exit. Escape the dark.', 250, 38);
  }

  function drawVignette() {
    const g = ctx.createRadialGradient(W * 0.45, H * 0.55, 120, W * 0.5, H * 0.5, 520);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  return { drawFrame, layout, W, H, main };
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

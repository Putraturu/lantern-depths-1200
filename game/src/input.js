export function createInput() {
  const keysDown = new Set();
  const pressed = new Set();
  const listeners = { toggleMinimap: null, restart: null, enter: null, clickCell: null };

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','m','r','enter',' '].includes(k)) {
      e.preventDefault();
    }
    if (!keysDown.has(k)) pressed.add(k);
    keysDown.add(k);
    if (k === 'm' && listeners.toggleMinimap) listeners.toggleMinimap();
    if (k === 'r' && listeners.restart) listeners.restart();
    if ((k === 'enter' || k === ' ') && listeners.enter) listeners.enter();
  }

  function onKeyUp(e) {
    keysDown.delete(e.key.toLowerCase());
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function consumeDirection() {
    // prioritize most recently relevant by checking pressed then held in stable order
    const order = [
      ['arrowup', 'w', { dx: 0, dy: -1 }],
      ['arrowdown', 's', { dx: 0, dy: 1 }],
      ['arrowleft', 'a', { dx: -1, dy: 0 }],
      ['arrowright', 'd', { dx: 1, dy: 0 }],
    ];
    for (const [a, b, dir] of order) {
      if (pressed.has(a) || pressed.has(b)) {
        pressed.delete(a); pressed.delete(b);
        return dir;
      }
    }
    // held keys allow continuous movement when not moving
    for (const [a, b, dir] of order) {
      if (keysDown.has(a) || keysDown.has(b)) return dir;
    }
    return null;
  }

  function bindMinimapClick(canvas, getLayout) {
    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
      const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
      const layout = getLayout();
      if (!layout) return;
      const mm = layout.minimap;
      if (sx >= mm.x && sx <= mm.x + mm.w && sy >= mm.y && sy <= mm.y + mm.h) {
        const cellX = Math.floor((sx - mm.x) / mm.cell);
        const cellY = Math.floor((sy - mm.y) / mm.cell);
        if (listeners.clickCell) listeners.clickCell(cellX, cellY, mm);
      } else if (listeners.clickCell) {
        // also allow clicking main view to move toward tile
        const main = layout.main;
        if (sx >= main.x && sx <= main.x + main.w && sy >= mm.y && sy <= main.y + main.h) {
          const tx = Math.floor((sx - main.x) / main.tile + main.originX);
          const ty = Math.floor((sy - main.y) / main.tile + main.originY);
          listeners.clickCell(tx, ty, { mode: 'world' });
        }
      }
    });
  }

  return {
    consumeDirection,
    bindMinimapClick,
    onToggleMinimap(fn) { listeners.toggleMinimap = fn; },
    onRestart(fn) { listeners.restart = fn; },
    onEnter(fn) { listeners.enter = fn; },
    onClickCell(fn) { listeners.clickCell = fn; },
  };
}

export function startDrag(e, { onMove, onEnd }) {
  e.preventDefault();
  let moved = false;
  const move = (ev) => {
    moved = true;
    onMove(ev);
  };
  const up = (ev) => {
    document.removeEventListener("mousemove", move);
    document.removeEventListener("mouseup", up);
    if (moved) onEnd?.(ev);
  };
  document.addEventListener("mousemove", move);
  document.addEventListener("mouseup", up);
}

const SNAP_EDGE = 10;

export function snapRect(x, y, taskbar) {
  const h = window.innerHeight - taskbar;
  const w = window.innerWidth;
  if (y <= SNAP_EDGE) return { top: 0, left: 0, width: w, height: h };
  if (x <= SNAP_EDGE) return { top: 0, left: 0, width: Math.round(w / 2), height: h };
  if (x >= w - SNAP_EDGE) return { top: 0, left: Math.round(w / 2), width: w - Math.round(w / 2), height: h };
  return null;
}

export function dragWindow(e, win, update, onDrop, onHover) {
  if (e.button !== 0 || e.target.closest("button")) return;
  let offsetX = e.clientX - win.rect.left;
  let offsetY = e.clientY - win.rect.top;
  let restored = !win.maximized;

  startDrag(e, {
    onMove(ev) {
      onHover(ev);
      if (!restored) {
        restored = true;
        const prev = win.prevRect;
        const left = Math.max(0, ev.clientX - Math.round(prev.width * (ev.clientX / window.innerWidth)));
        offsetX = ev.clientX - left;
        offsetY = ev.clientY;
        update({ maximized: false, rect: { ...prev, left, top: 0 } });
        return;
      }
      update((w) => ({ rect: { ...w.rect, left: ev.clientX - offsetX, top: Math.max(0, ev.clientY - offsetY) } }));
    },
    onEnd: (ev) => onDrop?.(ev),
  });
}

const MIN_W = 280;
const MIN_H = 180;

export function resizeWindow(e, dir, win, update) {
  if (win.maximized) return;
  e.stopPropagation();
  const start = { x: e.clientX, y: e.clientY, ...win.rect };

  startDrag(e, {
    onMove(ev) {
      const dx = ev.clientX - start.x;
      const dy = ev.clientY - start.y;
      const rect = { top: start.top, left: start.left, width: start.width, height: start.height };
      if (dir.includes("e")) rect.width = Math.max(MIN_W, start.width + dx);
      if (dir.includes("s")) rect.height = Math.max(MIN_H, start.height + dy);
      if (dir.includes("w")) {
        rect.width = Math.max(MIN_W, start.width - dx);
        rect.left = start.left + start.width - rect.width;
      }
      if (dir.includes("n")) {
        rect.height = Math.max(MIN_H, start.height - dy);
        rect.top = start.top + start.height - rect.height;
      }
      update({ rect });
    },
  });
}

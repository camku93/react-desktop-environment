import { useState } from "react";

const THRESHOLD = 5;

function track(e, onMove, onEnd) {
  const { clientX: x, clientY: y } = e;
  let moved = false;
  const move = (ev) => {
    if (!moved && Math.hypot(ev.clientX - x, ev.clientY - y) < THRESHOLD) return;
    moved = true;
    onMove(ev, ev.clientX - x, ev.clientY - y);
  };
  const end = (ev) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    onEnd(ev, moved && ev.type === "pointerup", ev.clientX - x, ev.clientY - y);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}

let hovered = null;

function hoverTarget(el) {
  if (hovered === el) return;
  hovered?.removeAttribute("data-drop-hover");
  el?.setAttribute("data-drop-hover", "");
  hovered = el;
}

function dropTarget(ev, group) {
  const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest("[data-drop-dir]");
  return el && !group.includes(el.dataset.dropDir) ? el : null;
}

export default function useSelection(rootRef) {
  const [selected, setSelected] = useState([]);
  const [band, setBand] = useState(null);

  const startBand = (e) => {
    if (e.button !== 0) return;
    const root = rootRef.current;
    const box = root.getBoundingClientRect();
    if (e.clientX > box.left + root.clientWidth) return;
    const base = e.ctrlKey || e.shiftKey ? selected : [];
    const { clientX, clientY } = e;
    setSelected(base);

    track(
      e,
      (ev) => {
        const x = Math.max(box.left, Math.min(box.right, ev.clientX));
        const y = Math.max(box.top, Math.min(box.bottom, ev.clientY));
        const rect = { left: Math.min(x, clientX), top: Math.min(y, clientY), right: Math.max(x, clientX), bottom: Math.max(y, clientY) };
        const hits = [...root.querySelectorAll("[data-icon]")].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.left < rect.right && r.right > rect.left && r.top < rect.bottom && r.bottom > rect.top;
        });
        setSelected([...new Set([...base, ...hits.map((el) => el.dataset.icon)])]);
        setBand(rect);
      },
      () => setBand(null)
    );
  };

  const press = (e, path, { onDrag, onDrop }) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (e.ctrlKey || e.shiftKey || e.metaKey) {
      return setSelected((list) => (list.includes(path) ? list.filter((p) => p !== path) : [...list, path]));
    }
    const group = selected.includes(path) ? selected : [path];
    setSelected(group);

    track(
      e,
      (ev, dx, dy) => {
        const target = dropTarget(ev, group);
        hoverTarget(target);
        onDrag({ group, dx, dy, x: ev.clientX, y: ev.clientY, target });
      },
      (ev, moved, dx, dy) => {
        hoverTarget(null);
        onDrag(null);
        if (moved) onDrop({ group, dx, dy, x: ev.clientX, y: ev.clientY, target: dropTarget(ev, group) });
        else setSelected([path]);
      }
    );
  };

  const pick = (path) => {
    const group = selected.includes(path) ? selected : [path];
    setSelected(group);
    return group;
  };

  return { selected, setSelected, band, startBand, press, pick };
}

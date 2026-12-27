import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../Icon.jsx";

const WIDTH = 264;
const ROW = 28;
const panel = "w-[264px] bg-surface/90 backdrop-blur-md border border-ui-900/50 shadow-[0_0_25px_rgba(0,0,0,0.5)] font-mono text-sm py-1";

const heightOf = (items) => items.reduce((h, item) => h + (item === "-" ? 9 : ROW), 10);

function ItemIcon({ item }) {
  if (item.icon) return <Icon icon={item.icon} size="1rem" />;
  if (item.checked !== undefined) return <i className={`${item.checked ? "fas fa-square-check" : "far fa-square"} text-xs`} />;
  return item.fa ? <i className={`fas ${item.fa} text-xs`} /> : null;
}

function Items({ items, x, y }) {
  const [open, setOpen] = useState(null);

  return items.map((item, i) => {
    if (item === "-") return <div key={i} className="my-1 border-t border-ui-900/40" />;
    const sub = !item.disabled && item.items;
    const hold = (e) => {
      if (e.target.closest("[data-row]") !== e.currentTarget) return;
      e.stopPropagation();
      if (sub) setOpen(i);
    };
    const rowY = y + 5 + heightOf(items.slice(0, i)) - 10;
    const flipX = x + WIDTH * 2 > window.innerWidth;
    const subHeight = sub ? heightOf(sub) : 0;
    return (
      <div
        key={i}
        data-row
        onClick={item.disabled || sub ? hold : item.action}
        onPointerEnter={() => setOpen(sub ? i : null)}
        className={`relative flex items-center gap-2 px-3 h-7 ${
          item.disabled ? "text-ui-800 cursor-default" : "cursor-pointer text-ui-400 hover:text-ui-200 hover:bg-accent-900/30"
        }`}
      >
        <span className={`w-4 shrink-0 flex justify-center ${item.disabled ? "opacity-40" : ""}`}>
          <ItemIcon item={item} />
        </span>
        <span className="truncate flex-1">{item.label}</span>
        {item.hint && <span className="text-ui-700 text-xs">{item.hint}</span>}
        {item.items && <i className="fas fa-caret-right text-xs" />}
        {sub && open === i && (
          <div
            className={`absolute ${panel} ${flipX ? "right-full" : "left-full"}`}
            style={{ top: Math.min(-5, window.innerHeight - 52 - subHeight - rowY) }}
          >
            <Items items={sub} x={flipX ? x - WIDTH : x + WIDTH} y={rowY} />
          </div>
        )}
      </div>
    );
  });
}

export default function ContextMenu({ x, y, items, onClose }) {
  useEffect(() => {
    const close = () => onClose();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("click", close);
    window.addEventListener("contextmenu", close, true);
    window.addEventListener("blur", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("contextmenu", close, true);
      window.removeEventListener("blur", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const left = Math.max(4, Math.min(x, window.innerWidth - WIDTH - 4));
  const top = Math.max(4, Math.min(y, window.innerHeight - heightOf(items) - 52));

  return createPortal(
    <div className={`fixed z-[9999] ${panel}`} style={{ left, top }} onContextMenu={(e) => e.preventDefault()}>
      <Items items={items} x={left} y={top} />
    </div>,
    document.body
  );
}

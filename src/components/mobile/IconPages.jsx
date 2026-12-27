import { useLayoutEffect, useRef, useState } from "react";
import Icon from "../Icon.jsx";

const DOTS = 40;

const TILE =
  "w-20 h-20 rounded-2xl bg-black/50 border border-ui-900/50 flex items-center justify-center shadow-[0_0_15px_rgba(0,0,0,0.5)] group-active:bg-accent-700/50 group-active:border-accent-500/70 group-active:shadow-[0_0_20px_rgba(0,0,0,0.5)] group-active:scale-95 transition-all duration-75";

export default function IconPages({ items, frozen, wide, onOpen }) {
  const boxRef = useRef(null);
  const pagesRef = useRef(null);
  const [grid, setGrid] = useState({ cols: 3, rows: 3, height: 134 });
  const [page, setPage] = useState(0);

  useLayoutEffect(() => {
    if (frozen) return;
    const box = boxRef.current;
    const fit = () => {
      const cols = wide ? 5 : 3;
      const height = 14 + Math.max(...[...pagesRef.current.querySelectorAll("button")].map((b) => b.offsetHeight));
      const rows = Math.max(1, Math.floor((box.clientHeight - DOTS) / height));
      setGrid((g) => (g.cols === cols && g.rows === rows && g.height === height ? g : { cols, rows, height }));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [frozen, wide, grid.cols]);

  const size = grid.cols * grid.rows;
  const pages = Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
  const current = Math.min(page, pages.length - 1);
  const goTo = (i) => pagesRef.current.scrollTo({ left: i * pagesRef.current.clientWidth, behavior: "smooth" });

  return (
    <div ref={boxRef} className="flex-1 min-h-0 flex flex-col">
      <div
        ref={pagesRef}
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex-1 min-h-0 -mx-4 flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {pages.map((list, i) => (
          <div
            key={i}
            className="w-full shrink-0 snap-start snap-always px-5 grid content-start gap-x-2"
            style={{ gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))`, gridAutoRows: grid.height }}
          >
            {list.map((item) => (
              <button key={item.id} onClick={() => onOpen(item)} className="self-start flex flex-col items-center gap-2 group select-none">
                <span className={TILE}>
                  <Icon icon={item.icon} size="3rem" />
                </span>
                <span className="text-white text-sm text-center leading-snug line-clamp-2 group-active:text-ui-300 transition-colors">{item.label}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="shrink-0 flex items-center justify-center" style={{ height: DOTS }}>
        {pages.length > 1 &&
          pages.map((_, i) => (
            <button key={i} aria-label={`Page ${i + 1}`} aria-current={i === current} onClick={() => goTo(i)} className="p-2">
              <span className={`block h-2 rounded-full transition-all duration-200 ${i === current ? "w-5 bg-accent-300" : "w-2 bg-accent-300/35"}`} />
            </button>
          ))}
      </div>
    </div>
  );
}

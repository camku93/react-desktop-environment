import { useEffect, useRef, useState } from "react";
import IconPages from "./IconPages.jsx";
import useStageSize from "../../hooks/useStageSize.js";
import Icon from "../Icon.jsx";

const PULL = 50;

export default function HomeScreen({ entries, find, hidden }) {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(false);
  const screenRef = useRef(null);
  const inputRef = useRef(null);
  const { w: width, h: height } = useStageSize();
  const search = query.trim().toLowerCase();
  const found = search ? [...entries.filter((e) => e.label.toLowerCase().includes(search)), ...find(search)] : [];

  useEffect(() => {
    const screen = screenRef.current;
    let start = null;
    let pulled = 0;
    const onStart = (e) => {
      start = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, top: screen.scrollTop } : null;
      pulled = 0;
    };
    const onMove = (e) => {
      if (!start) return;
      const dy = e.touches[0].clientY - start.y;
      pulled = Math.abs(dy) > Math.abs(e.touches[0].clientX - start.x) ? dy : 0;
      if (pulled > 0 && start.top <= 0 && e.cancelable) e.preventDefault();
    };
    const onEnd = () => {
      if (!start) return;
      if (pulled > PULL && start.top <= 0) {
        setShown(true);
        inputRef.current.focus({ preventScroll: true });
      } else if (pulled < -PULL && !inputRef.current.value) {
        setShown(false);
        inputRef.current.blur();
      }
      start = null;
    };
    screen.addEventListener("touchstart", onStart, { passive: true });
    screen.addEventListener("touchmove", onMove, { passive: false });
    screen.addEventListener("touchend", onEnd);
    return () => {
      screen.removeEventListener("touchstart", onStart);
      screen.removeEventListener("touchmove", onMove);
      screen.removeEventListener("touchend", onEnd);
    };
  }, []);

  const run = (item) => {
    inputRef.current.blur();
    setQuery("");
    setShown(false);
    item.run();
  };

  return (
    <div ref={screenRef} data-home className={`fixed inset-0 z-[100] pt-8 px-4 overscroll-none transition-opacity duration-200 ${hidden ? "opacity-0 pointer-events-none" : ""} ${search ? "overflow-y-auto pb-4" : "overflow-hidden pb-8"}`} style={search ? undefined : { height, bottom: "auto" }}>
      <div className={`w-full max-w-3xl mx-auto ${width > height ? "pt-5" : "pt-10"} font-mono ${search ? "" : "h-full flex flex-col"}`}>
        <div className={`shrink-0 grid transition-[grid-template-rows,opacity] duration-200 ease-out ${shown ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"}`}>
          <div className="overflow-hidden">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (found.length) run(found[0]);
              }}
              className="mb-7 mx-2 flex items-center gap-3 px-4 rounded-full border border-ui-900/60 bg-black/50 text-ui-500 focus-within:border-accent-600"
            >
              <i className="fas fa-magnifying-glass text-sm" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setShown(true)}
                onBlur={() => !query && setShown(false)}
                onKeyDown={(e) => e.key === "Escape" && (setQuery(""), setShown(false))}
                placeholder="Type to search"
                aria-label="Search"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                enterKeyHint="go"
                className="flex-1 min-w-0 py-2.5 bg-transparent outline-none text-base text-ui-200 placeholder:text-ui-500"
              />
              {query && (
                <button type="button" aria-label="Clear" onMouseDown={(e) => e.preventDefault()} onClick={() => (setQuery(""), setShown(document.activeElement === inputRef.current))} className="w-8 h-8 -mr-2">
                  <i className="fas fa-xmark" />
                </button>
              )}
            </form>
          </div>
        </div>

        {search ? (
          <div className="mx-2 space-y-1">
            {found.map((item) => (
              <button
                key={item.id}
                onClick={() => run(item)}
                className="w-full flex items-center gap-4 p-3 text-left rounded-xl bg-black/50 border border-ui-900/50 active:bg-accent-800/50"
              >
                <Icon icon={item.icon} size="2rem" />
                <span className="min-w-0">
                  <span className="block text-white">{item.label}</span>
                  <span className="block text-xs text-ui-400 truncate">{item.comment}</span>
                </span>
              </button>
            ))}
            {!found.length && <div className="py-6 text-center text-ui-400">Nothing found</div>}
          </div>
        ) : (
          <IconPages items={entries.filter((e) => e.entry && !e.entry.desktopOnly)} frozen={shown} wide={width > height} onOpen={run} />
        )}
      </div>
    </div>
  );
}

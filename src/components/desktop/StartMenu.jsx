import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "../../data/apps.js";
import { findFiles, menuEntries } from "../../menu.js";
import { useSystem } from "../../system.js";
import Icon from "../Icon.jsx";
import config from "../../../site.config.js";

const FAVORITES = ["files", "terminal", "news", "music", "pictures", "about"];

const POWER = [
  ["logout", "fa-right-from-bracket", "Log Out"],
  ["reboot", "fa-rotate-right", "Reboot"],
  ["poweroff", "fa-power-off", "Power Off"],
];

const sideButton = "w-11 h-10 flex items-center justify-center text-ui-400 hover:text-ui-200 hover:bg-accent-900/40 transition";

export default function StartMenu({ user, openApp, onClose, onContext, onReset, onPower }) {
  const system = useSystem();
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(-1);
  const [hint, setHint] = useState("");
  const listRef = useRef(null);

  const entries = menuEntries(user, openApp, onReset);
  const search = query.trim().toLowerCase();
  const shown = search
    ? [...entries.filter((e) => e.label.toLowerCase().includes(search)), ...findFiles(system, search)]
    : entries.filter((e) => (category === "all" ? e.category !== "places" : e.category === category));
  const current = search ? Math.max(0, Math.min(index, shown.length - 1)) : Math.min(index, shown.length - 1);

  useEffect(() => {
    listRef.current?.children[current]?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const run = (item) => {
    onClose();
    item.run();
  };

  const show = (id) => {
    setCategory(id);
    setQuery("");
    setIndex(-1);
  };

  const onKeyDown = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && shown.length) {
      e.preventDefault();
      setIndex((current + step + shown.length) % shown.length);
    } else if (e.key === "Tab") {
      e.preventDefault();
      const at = CATEGORIES.findIndex(([id]) => id === category);
      show(CATEGORIES[(at + (e.shiftKey ? -1 : 1) + CATEGORIES.length) % CATEGORIES.length][0]);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (shown[current]) run(shown[current]);
    } else if (e.key === "Escape") onClose();
  };

  const row = "flex items-center gap-3 px-3 py-1.5 border transition-colors cursor-pointer";

  return (
    <div
      data-start-menu
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      onPointerLeave={() => setHint("")}
      className="fixed bottom-12 left-2 w-[37rem] max-w-[calc(100vw-1rem)] h-[27rem] max-h-[calc(100vh-4rem)] flex bg-surface/90 backdrop-blur-md border border-ui-900/50 shadow-[0_0_25px_rgba(0,0,0,0.5)] font-mono text-sm text-ui-400 select-none z-[9999]"
    >
      <div className="w-14 shrink-0 flex flex-col items-center py-2 bg-ui-950/40 border-r border-ui-900/40">
        {FAVORITES.map((id) => {
          const item = entries.find((e) => e.id === id);
          return item && (
            <button key={id} title={item.label} onClick={() => run(item)} onPointerEnter={() => setHint(item.comment)} onContextMenu={(e) => onContext(e, item.entry)} className={sideButton}>
              <Icon icon={item.icon} size="1.5rem" />
            </button>
          );
        })}
        <div className="mt-auto w-8 border-t border-ui-900/60 mb-1" />
        {POWER.map(([id, icon, label]) => (
          <button key={id} title={label} onPointerEnter={() => setHint(label)} onClick={() => (onClose(), onPower(id))} className={sideButton}>
            <i className={`fas ${icon}`} />
          </button>
        ))}
      </div>

      <div className="flex-1 min-w-0 flex flex-col p-3 gap-3">
        <label className="flex items-center gap-2 px-2 py-1.5 bg-black/50 border border-ui-900/50 focus-within:border-accent-600">
          <i className="fas fa-magnifying-glass text-xs text-ui-600" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
              setHint("");
            }}
            placeholder="Type to search..."
            spellCheck={false}
            className="flex-1 min-w-0 bg-transparent outline-none text-ui-200 placeholder:text-ui-800"
          />
        </label>

        <div className="flex flex-1 min-h-0 gap-2">
          <div className="term-scroll w-[13.5rem] shrink-0 overflow-y-auto border-r border-ui-900/40 pr-2">
            {CATEGORIES.map(([id, label, icon]) => (
              <div
                key={id}
                onClick={() => show(id)}
                onPointerEnter={() => !search && show(id)}
                className={`${row} ${!search && category === id ? "bg-accent-900/40 border-ui-700/50 text-ui-100" : "border-transparent"} ${search ? "opacity-40" : ""}`}
              >
                <i className={`fas ${icon} w-4 text-center text-xs`} />
                <span className="truncate">{label}</span>
              </div>
            ))}
          </div>
          <div ref={listRef} className="term-scroll flex-1 min-w-0 overflow-y-auto">
            {shown.map((item, i) => (
              <div
                key={item.id}
                onClick={() => run(item)}
                onPointerMove={() => {
                  if (index !== i) setIndex(i);
                  setHint(item.comment);
                }}
                onContextMenu={(e) => item.entry && onContext(e, item.entry)}
                className={`${row} ${current === i ? "bg-accent-900/40 border-ui-700/50 text-ui-100" : "border-transparent"}`}
              >
                <Icon icon={item.icon} size="1.25rem" />
                <span className="truncate">{item.label}</span>
                {item.category === "files" && <span className="ml-auto max-w-[45%] shrink-0 truncate text-xs text-ui-600">{item.comment}</span>}
              </div>
            ))}
            {!shown.length && <div className="px-3 py-1.5 text-ui-700">Nothing found</div>}
          </div>
        </div>

        <div className="flex justify-between gap-4 text-xs text-ui-500 border-t border-ui-900/40 pt-2">
          <span className="truncate">{hint || shown[current]?.comment}</span>
          <span className="shrink-0">{user}@{config.hostname}</span>
        </div>
      </div>
    </div>
  );
}

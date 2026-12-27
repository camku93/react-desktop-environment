import { useRef, useState } from "react";
import Screen, { KeyBar } from "./Screen.jsx";

export default function Pager({ text, title, onExit }) {
  const ref = useRef(null);
  const [atEnd, setAtEnd] = useState(false);

  const scroll = (action) => {
    const el = ref.current;
    const line = 20;
    const page = el.clientHeight - line;
    const moves = {
      down: () => (el.scrollTop += line),
      up: () => (el.scrollTop -= line),
      pagedown: () => (el.scrollTop += page),
      pageup: () => (el.scrollTop -= page),
      top: () => (el.scrollTop = 0),
      bottom: () => (el.scrollTop = el.scrollHeight),
      quit: onExit,
    };
    moves[action]?.();
  };

  const KEYS = {
    j: "down", ArrowDown: "down", Enter: "down", k: "up", ArrowUp: "up", " ": "pagedown", PageDown: "pagedown", f: "pagedown",
    b: "pageup", PageUp: "pageup", g: "top", Home: "top", G: "bottom", End: "bottom", q: "quit", Q: "quit", Escape: "quit",
  };

  const onKey = (e) => {
    const action = KEYS[e.key] || (e.ctrlKey && e.key === "c" ? "quit" : null);
    if (!action) return;
    e.preventDefault();
    scroll(action);
  };

  return (
    <Screen onKey={onKey}>
      <div
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget;
          setAtEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 2);
        }}
        className="term-scroll flex-1 min-h-0 overflow-y-auto whitespace-pre-wrap break-words text-ui-300 pr-1"
      >
        {text}
      </div>
      <div className="shrink-0 mt-1">
        <span className="tui-bar px-1">{atEnd ? "(END)" : `${title} (press q to quit)`}</span>
      </div>
      <KeyBar
        keys={[["q", "quit", "quit"], ["space", "page down", "pagedown"], ["b", "page up", "pageup"], ["g", "top", "top"], ["G", "end", "bottom"]]}
        onPick={scroll}
      />
    </Screen>
  );
}

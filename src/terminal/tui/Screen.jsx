import { useEffect, useRef } from "react";

export default function Screen({ onKey, className = "", children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div
      ref={ref}
      tabIndex={0}
      onKeyDown={onKey}
      className={`flex flex-col flex-1 min-h-0 outline-none font-mono text-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function KeyBar({ keys, onPick }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-0.5 shrink-0 pt-1 text-xs">
      {keys.map(([key, label, action]) => (
        <button
          key={key + label}
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick?.(action ?? key)}
          className="text-ui-400 hover:text-ui-200 whitespace-nowrap"
        >
          <span className="tui-bar px-0.5">{key}</span> {label}
        </button>
      ))}
    </div>
  );
}

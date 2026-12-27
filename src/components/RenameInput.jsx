import { useRef } from "react";

export default function RenameInput({ initial, onDone, className = "" }) {
  const done = useRef(false);

  const finish = (value) => {
    if (done.current) return;
    done.current = true;
    onDone(value);
  };

  const stop = (e) => e.stopPropagation();

  return (
    <input
      autoFocus
      defaultValue={initial}
      onFocus={(e) => {
        const dot = initial.lastIndexOf(".");
        e.target.setSelectionRange(0, dot > 0 ? dot : initial.length);
      }}
      onBlur={(e) => finish(e.target.value)}
      onPointerDown={stop}
      onClick={stop}
      onDoubleClick={stop}
      onContextMenu={stop}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") finish(e.currentTarget.value);
        if (e.key === "Escape") finish(initial);
      }}
      spellCheck={false}
      className={`w-full text-center bg-black/70 border border-ui-500 text-ui-100 outline-none px-1 select-text ${className}`}
    />
  );
}

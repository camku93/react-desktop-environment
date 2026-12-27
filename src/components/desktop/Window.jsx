import Icon from "../Icon.jsx";
import { dragWindow, resizeWindow } from "./drag.js";

const HANDLES = {
  n: "top-0 left-1.5 right-1.5 h-1 cursor-n-resize",
  s: "bottom-0 left-1.5 right-1.5 h-1 cursor-s-resize",
  e: "right-0 top-1.5 bottom-1.5 w-1 cursor-e-resize",
  w: "left-0 top-1.5 bottom-1.5 w-1 cursor-w-resize",
  ne: "top-0 right-0 w-2 h-2 cursor-ne-resize",
  nw: "top-0 left-0 w-2 h-2 cursor-nw-resize",
  se: "bottom-0 right-0 w-2 h-2 cursor-se-resize",
  sw: "bottom-0 left-0 w-2 h-2 cursor-sw-resize",
};

const controlClass = "hover:text-ui-300 text-base leading-none w-[1.2em] text-center";

export default function Window({ win, app, focused, onFocus, onUpdate, onDrop, onHover, onMinimize, onMaximize, onClose, children }) {
  const { rect } = win;

  return (
    <div
      className="win-glass text-ui-400"
      style={{ ...rect, zIndex: focused ? 9500 : win.z, display: win.minimized ? "none" : "flex" }}
      data-window
      onMouseDown={onFocus}
    >
      <div
        className="flex justify-between items-center bg-ui-950/70 backdrop-blur-sm px-3 py-2 cursor-move border-b border-ui-900/30 shrink-0 select-none"
        onMouseDown={(e) => dragWindow(e, win, onUpdate, onDrop, onHover)}
        onDoubleClick={onMaximize}
      >
        <span className="flex items-center text-base gap-1.5">
          <span className="mr-1 inline-flex">
            <Icon icon={app.icon} size="1.25rem" />
          </span>
          {app.label}
        </span>
        <div className="flex items-center gap-3">
          <button onClick={onMinimize} className={controlClass} title="Minimize">—</button>
          <button onClick={onMaximize} className={controlClass} title="Maximize/Restore">⊡</button>
          <button onClick={onClose} className={controlClass} title="Close">x</button>
        </div>
      </div>

      <div className="p-3 text-base flex-1 min-h-0 overflow-auto flex flex-col">{children}</div>

      {Object.entries(HANDLES).map(([dir, cls]) => (
        <div key={dir} className={`absolute z-10 ${cls}`} onMouseDown={(e) => resizeWindow(e, dir, win, onUpdate)} />
      ))}
    </div>
  );
}

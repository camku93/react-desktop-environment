import { APPS, ICONS } from "../../data/apps.js";
import Tray from "./Tray.jsx";
import Icon from "../Icon.jsx";

export default function Taskbar({ windows, idle, onToggle, onStart }) {
  const active = !idle && windows.filter((w) => !w.minimized).reduce((top, w) => (!top || w.z > top.z ? w : top), null)?.id;
  return (
    <div className="fixed bottom-0 left-0 w-full h-12 flex items-center justify-between px-3 before:absolute before:inset-0 before:-z-10 before:bg-surface/80 before:backdrop-blur-md border-t border-ui-900/20 z-[9998]">
      <div className="flex items-center gap-2">
        <button
          data-start-menu
          onClick={onStart}
          title="Start"
          aria-label="Start"
          className="w-11 h-11 flex items-center justify-center text-accent-400 hover:text-accent-300 hover:bg-accent-500/20 transition"
        >
          <Icon icon={ICONS.start} size="1.75rem" />
        </button>
        <div className="flex gap-2 text-white">
          {windows.map((w) => (
            <button
              key={w.id}
              onClick={() => onToggle(w.id)}
              className={`w-11 h-11 shrink-0 flex items-center justify-center transition ${
                w.id === active ? "bg-accent-900/40 hover:bg-accent-800" : "hover:bg-accent-900/30"
              }`}
            >
              <Icon icon={APPS[w.type].icon} size="1.4rem" />
            </button>
          ))}
        </div>
      </div>
      <Tray />
    </div>
  );
}

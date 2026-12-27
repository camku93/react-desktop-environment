import { APPS } from "../../data/apps.js";
import Icon from "../Icon.jsx";

export default function WindowSwitcher({ windows, index }) {
  return (
    <div className="fixed inset-0 flex items-center justify-center z-[9999] pointer-events-none">
      <div className="flex gap-3 p-4 bg-surface/90 backdrop-blur-md border border-ui-900/50 shadow-[0_0_25px_rgba(0,0,0,0.5)]">
        {windows.map((w, i) => (
          <div
            key={w.id}
            className={`w-24 flex flex-col items-center gap-2 p-2 border ${
              i === index ? "bg-accent-500/25 border-ui-500/50" : "border-transparent"
            }`}
          >
            <Icon icon={APPS[w.type].icon} size="2.5rem" />
            <span className="text-xs font-mono text-ui-300 truncate max-w-full">{APPS[w.type].label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

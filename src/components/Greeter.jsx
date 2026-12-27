import config from "../../site.config.js";
import useClock from "../hooks/useClock.js";
import Icon from "./Icon.jsx";

const button = "flex flex-col items-center gap-2 w-24 py-3 border border-ui-900/60 bg-black/50 text-ui-400 hover:text-ui-100 hover:bg-accent-900/40 hover:border-accent-600/70 transition";

export default function Greeter({ onLogin, onReboot, onPowerOff }) {
  const time = useClock();

  return (
    <div className="fixed inset-0 z-[99980] flex flex-col items-center justify-center gap-10 bg-black/90 backdrop-blur-md font-mono select-none">
      <Icon icon={config.logo} size="7rem" className="drop-shadow-[0_0_14px_rgba(0,0,0,0.5)]" />
      <div className="text-center">
        <div className="text-6xl sm:text-7xl text-ui-200 tracking-wider drop-shadow-[0_0_12px_rgba(0,0,0,0.5)]">{time}</div>
        <div className="text-ui-500 text-sm mt-2">
          {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
        </div>
      </div>
      <div className="flex gap-4 text-xs">
        <button className={button} onClick={onLogin} autoFocus>
          <i className="fas fa-right-to-bracket text-lg" />
          log in
        </button>
        <button className={button} onClick={onReboot}>
          <i className="fas fa-rotate-right text-lg" />
          reboot
        </button>
        <button className={button} onClick={onPowerOff}>
          <i className="fas fa-power-off text-lg" />
          power off
        </button>
      </div>
    </div>
  );
}

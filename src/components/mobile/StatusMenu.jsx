import { useState } from "react";
import useClock from "../../hooks/useClock.js";
import { music, useMusic } from "../../music.js";
import { SONGS } from "../../data/songs.js";
import VolumeSlider from "../VolumeSlider.jsx";
import { useSystem } from "../../system.js";
import useOnline from "../../hooks/useOnline.js";
import Icon from "../Icon.jsx";
import config from "../../../site.config.js";

const POWER = [
  ["logout", "fa-right-from-bracket", "Log Out"],
  ["reboot", "fa-rotate-right", "Reboot"],
  ["poweroff", "fa-power-off", "Power Off"],
];

export default function StatusMenu({ user, buttons, onPower }) {
  const time = useClock();
  const track = useMusic();
  const { openApp } = useSystem();
  const [open, setOpen] = useState(false);
  const online = useOnline();
  const song = track.loaded ? SONGS[track.index] : null;

  const setVolume = (v) => {
    music.setVolume(v);
    localStorage.setItem("desktop-volume", String(v));
  };

  const dismiss = (e) => {
    e.preventDefault();
    setOpen(false);
  };

  return (
    <>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-3 text-white/70">
        {track.playing && <i className="fas fa-music text-xs text-ui-400" />}
        <i className={`fas fa-wifi text-xs ${online ? "" : "opacity-30"}`} />
        <i className={`fas ${track.volume === 0 ? "fa-volume-xmark" : "fa-volume-high"} text-xs`} />
        <span>{time}</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[9998]" onClick={() => setOpen(false)} onTouchEnd={dismiss} />
          <div className="fixed top-9 right-2 left-2 sm:left-auto sm:w-80 z-[9999] bg-surface/90 backdrop-blur-lg border border-ui-900/60 shadow-[0_0_25px_rgba(0,0,0,0.5)] p-4 space-y-4 text-ui-300">
            <div className="flex items-center gap-3">
              <i className={`fas ${track.volume === 0 ? "fa-volume-xmark" : "fa-volume-high"} w-5 text-ui-400`} />
              <VolumeSlider value={track.volume} onChange={setVolume} />
              <span className="w-[4ch] text-right text-sm text-ui-400">{Math.round(track.volume * 100)}%</span>
            </div>
            <div className="flex items-center gap-3">
              <i className="fas fa-wifi w-5 text-ui-400" />
              <span className="flex-1">{online ? "Connected" : "Offline"}</span>
            </div>
            {song && (
              <div className="flex items-center gap-2 border border-ui-900/50 p-2">
                <button className="flex-1 min-w-0 h-8 text-left truncate text-sm" onClick={() => (setOpen(false), openApp("music"))}>{song.title}</button>
                <button className="w-8 h-8" onClick={() => music.prev()}><i className="fas fa-backward-step" /></button>
                <button className="w-8 h-8" onClick={() => music.toggle()}><i className={`fas ${track.playing ? "fa-pause" : "fa-play"}`} /></button>
                <button className="w-8 h-8" onClick={() => music.next()}><i className="fas fa-forward-step" /></button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              {buttons.map((item) => (
                <button
                  key={item.id}
                  onClick={() => (setOpen(false), item.run())}
                  className="flex items-center gap-2 px-3 py-3 text-left text-sm last:odd:col-span-2 border border-ui-700/60 bg-accent-900/40 active:bg-accent-800/60"
                >
                  <Icon icon={item.icon} size="1.25rem" />
                  {item.label}
                </button>
              ))}
            </div>
            <div className="text-xs text-ui-500">{user}@{config.hostname}</div>
            <div className="grid grid-cols-3 gap-2">
              {POWER.map(([id, icon, label]) => (
                <button
                  key={id}
                  onClick={() => (setOpen(false), onPower(id))}
                  className="flex flex-col items-center gap-1 py-2 border border-ui-900/50 bg-ui-950/30 active:bg-accent-800/50"
                >
                  <i className={`fas ${icon}`} />
                  <span className="text-[length:calc(0.65rem*var(--type-scale))]">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}

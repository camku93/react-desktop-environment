import { useEffect, useRef, useState } from "react";
import useClock from "../../hooks/useClock.js";
import { music, useMusic } from "../../music.js";
import { SONGS } from "../../data/songs.js";
import VolumeSlider from "../VolumeSlider.jsx";
import { useSystem } from "../../system.js";
import useOnline from "../../hooks/useOnline.js";

const popup = "absolute bottom-full right-0 mb-2 bg-surface/90 backdrop-blur-md border border-ui-900/60 shadow-[0_0_25px_rgba(0,0,0,0.5)] font-mono text-sm text-ui-300 z-[9999]";
const trayButton = "h-11 px-2 flex items-center justify-center gap-2 text-white/70 hover:text-ui-200 hover:bg-accent-900/30 transition";

const volumeIcon = (v) => (v === 0 ? "fa-volume-xmark" : v < 0.5 ? "fa-volume-low" : "fa-volume-high");

function Calendar() {
  const today = new Date();
  const [offset, setOffset] = useState(0);
  const view = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const cells = [...Array(view.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const isToday = (d) => offset === 0 && d === today.getDate();

  return (
    <div className="p-3 w-64">
      <div className="text-ui-200">{today.toLocaleDateString(undefined, { weekday: "long" })}</div>
      <div className="text-ui-500 text-xs mb-3">{today.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</div>
      <div className="flex items-center justify-between mb-2">
        <button className="px-2 text-ui-500 hover:text-ui-200" onClick={() => setOffset((o) => o - 1)}>‹</button>
        <span className="text-ui-300">{view.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span>
        <button className="px-2 text-ui-500 hover:text-ui-200" onClick={() => setOffset((o) => o + 1)}>›</button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <span key={d} className="text-ui-600 py-1">{d}</span>
        ))}
        {cells.map((d, i) => (
          <span key={i} className={`py-1 ${isToday(d) ? "bg-accent-700/60 text-white" : d ? "text-ui-300" : ""}`}>{d}</span>
        ))}
      </div>
    </div>
  );
}

export default function Tray() {
  const time = useClock();
  const track = useMusic();
  const { openApp } = useSystem();
  const [open, setOpen] = useState(null);
  const online = useOnline();
  const lastVolume = useRef(track.volume || 1);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(null);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const setVolume = (v) => {
    if (v > 0) lastVolume.current = v;
    music.setVolume(v);
    localStorage.setItem("desktop-volume", String(v));
  };

  const toggle = (name) => setOpen((o) => (o === name ? null : name));
  const song = track.loaded ? SONGS[track.index] : null;

  return (
    <div ref={ref} className="relative flex items-center">
      {song && (
        <div className="flex items-center mr-1">
          <button className={trayButton} onClick={() => music.prev()} title="Previous"><i className="fas fa-backward-step text-xs" /></button>
          <button className={trayButton} onClick={() => music.toggle()} title={track.playing ? "Pause" : "Play"}>
            <i className={`fas ${track.playing ? "fa-pause" : "fa-play"} text-xs w-3`} />
          </button>
          <button className={trayButton} onClick={() => music.next()} title="Next"><i className="fas fa-forward-step text-xs" /></button>
          <button className={`${trayButton} max-w-52`} onClick={() => openApp("music")} title="Open Music">
            <span className="text-xs font-mono truncate">{song.title}</span>
          </button>
        </div>
      )}

      <span className="h-11 px-2 flex items-center text-white/70" title={online ? "Connected" : "No internet connection"}>
        <i className={`fas fa-wifi text-sm ${online ? "" : "opacity-30"}`} />
      </span>

      <button
        className={trayButton}
        onClick={() => toggle("volume")}
        onWheel={(e) => setVolume(Math.max(0, Math.min(1, +(track.volume - Math.sign(e.deltaY) * 0.05).toFixed(2))))}
        title={`Volume ${Math.round(track.volume * 100)}%`}
      >
        <i className={`fas ${volumeIcon(track.volume)} text-sm w-4`} />
      </button>

      <button className={`${trayButton} font-mono text-base`} onClick={() => toggle("calendar")}>{time}</button>

      {open === "volume" && (
        <div className={`${popup} w-60 p-3`}>
          <div className="flex items-center justify-between mb-2">
            <span>Volume</span>
            <span className="text-ui-500">{Math.round(track.volume * 100)}%</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setVolume(track.volume ? 0 : lastVolume.current)} className="w-6 text-ui-400 hover:text-ui-200">
              <i className={`fas ${volumeIcon(track.volume)}`} />
            </button>
            <VolumeSlider value={track.volume} onChange={setVolume} />
          </div>
          <div className="text-ui-600 text-xs mt-2 truncate">{song ? `${song.title} — ${song.artist}` : "Nothing playing"}</div>
        </div>
      )}

      {open === "calendar" && (
        <div className={popup}>
          <Calendar />
        </div>
      )}
    </div>
  );
}

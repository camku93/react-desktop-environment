import { useEffect, useRef, useState } from "react";
import { bootTime } from "../shell.js";
import Screen, { KeyBar } from "./Screen.jsx";

const sample = (processes) =>
  processes().map((p) => ({
    ...p,
    cpu: p.cmd.includes("mpv") ? 3 + Math.random() * 4 : p.cmd.includes("Xorg") || p.cmd.includes("cinnamon") ? Math.random() * 6 : Math.random() < 0.2 ? Math.random() * 2 : 0,
  }));

const uptime = () => {
  const m = Math.floor((Date.now() - bootTime) / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
};

function Meter({ label, value, text, width }) {
  const filled = Math.round((value / 100) * width);
  return (
    <div className="whitespace-pre">
      <span className="text-ui-400">{label.padStart(3)}</span>[
      <span className="text-green-400">{"|".repeat(Math.min(filled, width))}</span>
      {" ".repeat(Math.max(0, width - filled))}
      <span className="text-ui-300">{text.padStart(12)}</span>]
    </div>
  );
}

export default function Top({ variant, processes, compact, onExit }) {
  const [procs, setProcs] = useState(() => sample(processes));
  const listRef = useRef(null);
  const width = compact ? 14 : 30;
  const [cores, setCores] = useState([8, 4, 6, 3]);

  useEffect(() => {
    const id = setInterval(() => {
      setProcs(sample(processes));
      setCores((c) => c.map(() => Math.random() * 18));
    }, 1500);
    return () => clearInterval(id);
  }, [processes]);

  const sorted = [...procs].sort((a, b) => b.cpu - a.cpu);
  const total = cores.reduce((a, b) => a + b, 0) / cores.length;
  const time = new Date().toTimeString().slice(0, 8);

  const onKey = (e) => {
    if (e.key === "q" || e.key === "F10" || e.key === "Escape" || (e.ctrlKey && e.key === "c")) {
      e.preventDefault();
      onExit();
      return;
    }
    const list = listRef.current;
    const page = list.clientHeight - 40;
    const top = { ArrowDown: list.scrollTop + 20, ArrowUp: list.scrollTop - 20, PageDown: list.scrollTop + page, PageUp: list.scrollTop - page, Home: 0, End: list.scrollHeight }[e.key];
    if (top === undefined) return;
    e.preventDefault();
    list.scrollTop = top;
  };

  const rows = sorted.map((p) => (
    <div key={p.pid} className="whitespace-pre text-ui-300">
      {String(p.pid).padStart(6)} {p.user.padEnd(8)} {variant === "htop" ? "20   0 " : " 20   0 "}
      {p.stat.padEnd(4)} {p.cpu.toFixed(1).padStart(5)} {p.mem.toFixed(1).padStart(5)}  0:0{Math.floor(Math.random() * 9)}.{String(Math.floor(Math.random() * 99)).padStart(2, "0")}{" "}
      <span className={p.user === "root" ? "text-ui-500" : "text-ui-200"}>{p.cmd}</span>
    </div>
  ));

  return (
    <Screen onKey={onKey}>
      {variant === "htop" ? (
        <div className="shrink-0 flex flex-wrap gap-x-6">
          <div>
            {cores.map((c, i) => <Meter width={width} key={i} label={String(i)} value={c} text={`${c.toFixed(1)}%`} />)}
            <Meter width={width} label="Mem" value={25} text="3.91G/15.6G" />
            <Meter width={width} label="Swp" value={0} text="0K/3.91G" />
          </div>
          <div className="text-ui-300 whitespace-pre">
            <div>Tasks: <span className="text-ui-200">{procs.length}</span>, 1 running</div>
            <div>Load average: <span className="text-ui-200">0.13 0.06 0.01</span></div>
            <div>Uptime: <span className="text-ui-200">{uptime()}</span></div>
          </div>
        </div>
      ) : (
        <div className="shrink-0 whitespace-pre text-ui-300">
          <div>top - {time} up {uptime()},  1 user,  load average: 0.13, 0.06, 0.01</div>
          <div>Tasks: {procs.length} total,   1 running, {procs.length - 1} sleeping,   0 stopped,   0 zombie</div>
          <div>%Cpu(s): {total.toFixed(1)} us,  0.8 sy,  0.0 ni, {(99 - total).toFixed(1)} id,  0.0 wa</div>
          <div>MiB Mem :  16000.0 total,   8000.4 free,   4000.0 used,   2598.1 buff/cache</div>
          <div>MiB Swap:   4000.0 total,   4000.0 free,      0.0 used.  12351.9 avail Mem</div>
        </div>
      )}
      <div ref={listRef} className="term-scroll flex-1 min-h-0 mt-2 overflow-auto [overflow-anchor:none]">
        <div className="min-w-max">
          <div className={`sticky top-0 whitespace-pre ${variant === "htop" ? "bg-green-400 text-black" : "tui-bar"}`}>
            {"   PID USER     PR  NI S    %CPU  %MEM    TIME+ COMMAND"}
          </div>
          {rows}
        </div>
      </div>
      <KeyBar keys={[["q", "Quit", "quit"]]} onPick={onExit} />
    </Screen>
  );
}

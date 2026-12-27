import config from "../../site.config.js";
import { bootTime } from "./shell.js";

export function formatUptime() {
  const mins = Math.floor((Date.now() - bootTime) / 60000);
  if (mins < 60) return `${mins} min`;
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, "0")}`;
}

const MONO_FONTS = ["SFMono-Regular", "Menlo", "Monaco", "Consolas", "Liberation Mono", "Courier New", "DejaVu Sans Mono"];

function terminalFont() {
  const g = document.createElement("canvas").getContext("2d");
  const width = (font) => ((g.font = `32px ${font}`), g.measureText("mmmmmmmmmmlli10").width);
  const base = ["monospace", "serif"].map(width);
  const found = MONO_FONTS.find((name) => ["monospace", "serif"].some((b, i) => width(`"${name}", ${b}`) !== base[i]));
  return found || "monospace";
}

export function systemInfo(fontSize) {
  const auto = {
    Uptime: () => formatUptime().replace(/^(\d+):(\d+)$/, "$1 hours, $2 mins"),
    Font: () => [terminalFont(), fontSize].filter(Boolean).join(" "),
  };
  return Object.entries(config.neofetch).map(([label, value]) => [label, value === "auto" ? (auto[label]?.() ?? "") : value]);
}

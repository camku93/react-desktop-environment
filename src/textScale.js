const LARGEST = 1.1;
const SAMPLE = "The quick brown fox";

function measure() {
  const probe = document.createElement("span");
  probe.dataset.textProbe = "";
  probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre;font:6.25rem/1 monospace";
  probe.textContent = SAMPLE;
  document.body.append(probe);
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = "100px monospace";
  const width = probe.offsetWidth / ctx.measureText(SAMPLE).width;
  const height = probe.offsetHeight / 100;
  const size = parseFloat(getComputedStyle(probe).fontSize) / 100;
  probe.remove();
  return Math.max(width, height, size);
}

export function limitTextScale() {
  if (!window.matchMedia("(hover: none) and (pointer: coarse)").matches) return;
  const apply = () => {
    const scale = measure();
    document.documentElement.style.setProperty("--type-scale", String(scale > LARGEST ? LARGEST / scale : 1));
  };
  apply();
  window.addEventListener("load", apply);
  document.addEventListener("visibilitychange", () => document.hidden || apply());
}

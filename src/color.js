import config from "../site.config.js";

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const GRAYS = [50, 50, 100, 200, 300, 400, 500, 600, 700, 700, 800];

export function applyColor() {
  const { style } = document.documentElement;
  style.setProperty("--color-surface", `var(--color-${config.gray}-900)`);
  SHADES.forEach((shade, i) => {
    style.setProperty(`--color-accent-${shade}`, `var(--color-${config.color}-${shade})`);
    style.setProperty(`--color-ui-${shade}`, `var(--color-${config.gray}-${GRAYS[i]})`);
  });
}

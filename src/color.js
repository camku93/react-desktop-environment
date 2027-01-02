import config from "../site.config.js";

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const GRAYS = [50, 50, 100, 200, 300, 400, 500, 600, 700, 700, 800];
const GRAY_ACCENTS = [50, 50, 100, 200, 300, 400, 400, 500, 600, 400, 700];
const GRAY_NAMES = ["zinc", "slate", "gray", "neutral", "stone"];

export function applyColor() {
  const { style } = document.documentElement;
  const accents = GRAY_NAMES.includes(config.color) ? GRAY_ACCENTS : SHADES;
  style.setProperty("--color-surface", `var(--color-${config.gray}-900)`);
  SHADES.forEach((shade, i) => {
    style.setProperty(`--color-accent-${shade}`, `var(--color-${config.color}-${accents[i]})`);
    style.setProperty(`--color-ui-${shade}`, `var(--color-${config.gray}-${GRAYS[i]})`);
  });
}

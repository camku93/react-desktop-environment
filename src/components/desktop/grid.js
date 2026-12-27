import { DESKTOP_LAUNCHERS, launcherFile } from "../../data/apps.js";

const KEY = "desktop-icons";
const DEFAULTS = DESKTOP_LAUNCHERS.map(launcherFile);
const TASKBAR = 48;

export const CELL_W = 104;
export const CELL_H = 116;
export const ORIGIN_X = 32;
export const ORIGIN_Y = 28;

const gridSize = () => ({
  cols: Math.max(1, Math.floor((window.innerWidth - ORIGIN_X) / CELL_W)),
  rows: Math.max(1, Math.floor((window.innerHeight - TASKBAR - ORIGIN_Y) / CELL_H)),
});

const cellKey = (c) => `${c.col},${c.row}`;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function loadPositions() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

const store = (positions) => localStorage.setItem(KEY, JSON.stringify(positions));

function freeCell(taken, start) {
  const { cols, rows } = gridSize();
  const total = cols * rows;
  for (let i = 0; i < total; i++) {
    const n = (start + i) % total;
    const cell = { col: Math.floor(n / rows), row: n % rows };
    if (!taken.has(cellKey(cell))) return cell;
  }
  return { col: cols - 1, row: rows - 1 };
}

export function layout(names) {
  const saved = loadPositions();
  const { cols, rows } = gridSize();
  const taken = new Set();
  const cells = {};
  const put = (name, cell) => {
    cells[name] = cell;
    taken.add(cellKey(cell));
  };
  for (const name of names) {
    const s = saved[name];
    if (s && s.col < cols && s.row < rows && !taken.has(cellKey(s))) put(name, s);
  }
  DEFAULTS.forEach((name, n) => names.includes(name) && !cells[name] && put(name, freeCell(taken, n)));
  for (const name of names) if (!cells[name]) put(name, freeCell(taken, 0));
  return cells;
}

export function keepNew(cells) {
  const saved = loadPositions();
  const fresh = Object.keys(cells).filter((name) => !saved[name] && !DEFAULTS.includes(name));
  if (fresh.length) store({ ...saved, ...Object.fromEntries(fresh.map((name) => [name, cells[name]])) });
}

export function arrange(names) {
  const { cols, rows } = gridSize();
  const cells = names.map((name, n) => [name, { col: Math.min(cols - 1, Math.floor(n / rows)), row: n % rows }]);
  store({ ...loadPositions(), ...Object.fromEntries(cells) });
}

const freeze = (cells) => ({ ...loadPositions(), ...cells });

const cellAt = (x, y) => {
  const { cols, rows } = gridSize();
  return { col: clamp(Math.floor((x - ORIGIN_X) / CELL_W), 0, cols - 1), row: clamp(Math.floor((y - ORIGIN_Y) / CELL_H), 0, rows - 1) };
};

export function placeAt(cells, names, x, y) {
  const { rows } = gridSize();
  const others = Object.entries(cells).filter(([name]) => !names.includes(name));
  const taken = new Set(others.map(([, cell]) => cellKey(cell)));
  const { col, row } = cellAt(x, y);
  const saved = freeze(cells);
  for (const name of names) {
    saved[name] = freeCell(taken, col * rows + row);
    taken.add(cellKey(saved[name]));
  }
  store(saved);
}

export function shifted(cells, names, dx, dy) {
  const { cols, rows } = gridSize();
  const from = names.map((name) => cells[name]);
  const col = clamp(Math.round(dx / CELL_W), -Math.min(...from.map((c) => c.col)), cols - 1 - Math.max(...from.map((c) => c.col)));
  const row = clamp(Math.round(dy / CELL_H), -Math.min(...from.map((c) => c.row)), rows - 1 - Math.max(...from.map((c) => c.row)));
  return Object.fromEntries(names.map((name) => [name, { col: cells[name].col + col, row: cells[name].row + row }]));
}

export function shiftIcons(cells, names, dx, dy) {
  const moved = shifted(cells, names, dx, dy);
  const targets = new Set(Object.values(moved).map(cellKey));
  const vacated = names.map((name) => cells[name]).filter((cell) => !targets.has(cellKey(cell)));
  const saved = { ...freeze(cells), ...moved };
  for (const [name, cell] of Object.entries(cells)) {
    if (!moved[name] && targets.has(cellKey(cell))) saved[name] = vacated.shift();
  }
  store(saved);
}

export function carryPosition(from, to) {
  const saved = loadPositions();
  if (!saved[from]) return;
  saved[to] = saved[from];
  delete saved[from];
  store(saved);
}

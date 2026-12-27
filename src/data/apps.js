import config from "../../site.config.js";

const { icons } = config;

export const LAUNCHER = config.apps;

export const APPS = {
  news: { label: "RSS News", icon: icons.news },
  about: { label: "About", icon: icons.about },
  music: { label: "Music", icon: icons.music },
  viewer: { label: "nsxiv", icon: icons.image },
  files: { label: "Files", icon: icons.files, multi: true },
  terminal: { label: "Terminal", icon: icons.terminal, multi: true },
  kate: { label: "Kate", icon: icons.document, multi: true },
  properties: { label: "Properties", icon: icons.document, multi: true },
  sysinfo: { label: "System Info", icon: icons.sysinfo },
};

for (const { id, label, icon } of LAUNCHER) {
  if (!APPS[id]) continue;
  if (label) APPS[id].label = label;
  if (icon) APPS[id].icon = icon;
}

export const CATEGORIES = [
  ["all", "All Applications", "fa-table-cells"],
  ["accessories", "Accessories", "fa-screwdriver-wrench"],
  ["graphics", "Graphics", "fa-image"],
  ["internet", "Internet", "fa-globe"],
  ["media", "Sound & Video", "fa-music"],
  ["system", "System", "fa-gear"],
  ["places", "Places", "fa-folder"],
];

export const WINDOW_SIZES = {
  terminal: { width: 620, height: 420 },
  properties: { width: 460, height: 420 },
  sysinfo: { width: 460, height: 460 },
  kate: { width: 640, height: 460 },
  about: { width: 640, height: 520 },
  music: { width: 480, height: 395 },
  news: { width: 680, height: 440 },
  files: { width: 640, height: 440 },
  viewer: { width: 660, height: 520 },
  default: { width: 480, height: 520 },
};

export const launcherItem = (entry) => ({ icon: icons[entry.id] ?? icons.program, ...APPS[entry.id], ...entry });

export const execOf = (entry) => (entry.path ? `files ${entry.path}` : entry.id);

export const ICONS = { ...icons, ...Object.fromEntries(LAUNCHER.map((entry) => [entry.id, launcherItem(entry).icon])) };

export const launcherFile = (entry) => `${launcherItem(entry).label.toLowerCase().replace(/[\s/]+/g, "-")}.desktop`;

export function launcherNode(entry) {
  const { id, label, href } = launcherItem(entry);
  const target = href ? `Type=Link\nName=${label}\nURL=${href}` : `Type=Application\nName=${label}\nExec=${execOf(entry)}`;
  return { type: "file", content: `[Desktop Entry]\n${target}\nIcon=${id}\n` };
}

export const DESKTOP_LAUNCHERS = LAUNCHER.filter((e) => !e.menuOnly);

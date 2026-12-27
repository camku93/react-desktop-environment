import config from "../site.config.js";
import { ICONS, LAUNCHER, launcherItem } from "./data/apps.js";
import { ensureTrash, launch, listDir, openPath, placesFor } from "./files.js";
import { homeDir, inTrash, parentOf } from "./terminal/shell.js";

export function menuEntries(user, openApp, onReset) {
  const apps = LAUNCHER.map((entry) => ({ ...launcherItem(entry), entry, run: () => launch(entry, { openApp, user }) }));
  const system = [
    { id: "sysinfo", label: "System Info", icon: ICONS.sysinfo, comment: "Show details about this system", run: () => openApp("sysinfo") },
    { id: "monitor", label: "System Monitor", icon: ICONS.program, comment: "See what's running", run: () => openApp("terminal", { command: "htop" }) },
    { id: "reset", label: `Reset ${config.name}`, icon: ICONS.reset, comment: "Erase your changes and start over", run: onReset },
  ].map((item) => ({ ...item, category: "system" }));
  const places = placesFor(user).map(([icon, label, path]) => ({
    id: path,
    label,
    icon,
    category: "places",
    comment: label === "Trash" ? "Deleted files" : path,
    run: () => {
      if (label === "Trash") ensureTrash(user);
      openApp("files", { path });
    },
  }));
  return [...apps, ...system, ...places];
}

const FOUND = 30;

export function findFiles(system, search) {
  const { user } = system;
  const home = homeDir({ user });
  const places = new Set(placesFor(user).map(([, , path]) => path));
  const hits = [];
  const walk = (dir) => {
    for (const { path, name, node, launcher, link, icon } of listDir(dir)) {
      if (!node || launcher || inTrash(path)) continue;
      if (name.toLowerCase().includes(search) && !places.has(path)) {
        hits.push({ id: path, label: name, icon, category: "files", comment: parentOf(path).replace(home, "~"), run: () => openPath(path, system) });
      }
      if (node.type === "dir" && !link) walk(path);
    }
  };
  walk(home);
  const rank = (item) => (item.label.toLowerCase().startsWith(search) ? 0 : 1);
  return hits.sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label)).slice(0, FOUND);
}

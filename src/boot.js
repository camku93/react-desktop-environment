const SEEN = "desktop-booted";
const REBOOT = "desktop-reboot";

function hardReload() {
  const nav = performance.getEntriesByType?.("navigation")[0];
  if (nav?.type !== "reload") return false;
  return performance
    .getEntriesByType("resource")
    .some((e) => e.name.startsWith(location.origin) && e.encodedBodySize > 2000 && e.transferSize >= e.encodedBodySize);
}

function decide() {
  if (sessionStorage.getItem(REBOOT)) {
    sessionStorage.removeItem(REBOOT);
    return true;
  }
  return !localStorage.getItem(SEEN) || hardReload();
}

export const bootOnLoad = decide();

export const markBooted = () => localStorage.setItem(SEEN, "1");

export function resetSite() {
  Object.keys(localStorage)
    .filter((key) => key.startsWith("desktop-"))
    .forEach((key) => localStorage.removeItem(key));
  location.reload();
}

export function reboot() {
  sessionStorage.setItem(REBOOT, "1");
  location.reload();
}

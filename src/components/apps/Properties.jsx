import Icon from "../Icon.jsx";
import { useState } from "react";
import { useSystem } from "../../system.js";
import useFs from "../../hooks/useFs.js";
import { PHOTOS, photoIndex } from "../../data/photos.js";
import { baseName, canWrite, holdsTrash, lgetNode, mediaName, parentOf } from "../../terminal/shell.js";
import { accessed, created, describe, measure, modified, rename, typeOf } from "../../files.js";

const FREE_SPACE = "458 GB";

function formatSize(n) {
  if (n < 1000) return `${n} bytes`;
  const units = ["kB", "MB", "GB"];
  let v = n;
  let u = -1;
  do v /= 1000, u++;
  while (v >= 1000 && u < units.length - 1);
  return `${v.toFixed(1)} ${units[u]} (${n.toLocaleString("en-US")} bytes)`;
}

function formatDate(ms) {
  const parts = new Intl.DateTimeFormat("en-US", {
    weekday: "short", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true, timeZoneName: "short",
  }).formatToParts(ms);
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${p.weekday} ${p.day} ${p.month} ${p.year} ${p.hour}:${p.minute}:${p.second} ${p.dayPeriod} ${p.timeZoneName}`;
}

function Row({ label, children }) {
  return (
    <>
      <span className="text-ui-500">{label}:</span>
      <span className="[overflow-wrap:anywhere] text-ui-200">{children}</span>
    </>
  );
}

const Gap = () => <span className="col-span-2 h-2" />;

export default function Properties({ initialPaths, root = false, onClose }) {
  const system = useSystem();
  const user = root ? "root" : system.user;
  const [paths, setPaths] = useState(initialPaths);
  const [error, setError] = useState("");
  useFs();

  const [path] = paths;
  const many = paths.length > 1;
  const item = describe(path);
  const { node, name, label, link, icon } = item;
  const folder = node?.type === "dir";
  const missing = !many && !lgetNode(path);
  const photo = PHOTOS[photoIndex(mediaName(path))];
    const sizes = paths.map((p) => measure(user, p));
  const total = sizes.reduce((sum, s) => sum + s.size, 0);
  const contents = sizes.reduce((sum, s) => sum + s.items, 0);
  const [kind, mime] = typeOf(item);
  const editable = !many && !missing && path !== "/" && canWrite({ user }, parentOf(path)) && !holdsTrash(path);

  const commit = (value) => {
    const result = rename(user, path, value);
    setError(result.error || "");
    if (!result.error) setPaths([result.path]);
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 font-mono text-sm">
      {missing ? (
        <div className="flex-1 text-red-400">"{baseName(path)}" no longer exists.</div>
      ) : (
        <div className="term-scroll flex-1 min-h-0 overflow-y-auto flex gap-4">
          <div className="w-16 h-16 shrink-0 border border-ui-900/50 bg-black/40 flex items-center justify-center overflow-hidden">
            {many ? (
              <span className="text-ui-300">{paths.length}</span>
            ) : photo && node?.binary ? (
              <img src={photo.thumb} alt="" className="max-w-full max-h-full" />
            ) : (
              <Icon icon={icon} size="3rem" />
            )}
          </div>
          <div className="flex-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 content-start">
            <Row label="Name">
              {editable ? (
                <input
                  key={path + label}
                  defaultValue={label}
                  onBlur={(e) => commit(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  spellCheck={false}
                  className="w-full bg-black/50 border border-ui-900/50 px-2 py-0.5 outline-none focus:border-accent-600"
                />
              ) : many ? (
                paths.map((p) => describe(p).label).join(", ")
              ) : (
                name || "/"
              )}
            </Row>
            <Row label="Type">{many ? `${paths.length} items` : `${kind} (${mime})`}</Row>
            {link && <Row label="Link target">{lgetNode(path).target}</Row>}
            {(folder || many) && (
              <Row label="Contents">
                {many ? contents + paths.length : contents} item{(many ? contents + paths.length : contents) === 1 ? "" : "s"}
                {sizes.some((s) => s.unreadable) && <div>(some contents unreadable)</div>}
              </Row>
            )}
            <Row label="Size">{formatSize(total)}</Row>
            <Gap />
            <Row label="Location">{parentOf(path)}</Row>
            <Row label="Volume">unknown</Row>
            {!many && (
              <>
                <Gap />
                {!folder && <Row label="Accessed">{formatDate(accessed(node))}</Row>}
                {!folder && <Row label="Created">{formatDate(created(node))}</Row>}
                <Row label="Modified">{formatDate(modified(node))}</Row>
              </>
            )}
            {folder && !many && (
              <>
                <Gap />
                <Row label="Free space">{FREE_SPACE}</Row>
              </>
            )}
          </div>
        </div>
      )}
      <div className="flex items-center justify-end gap-3 pt-2 shrink-0">
        <span className="flex-1 text-red-400 text-xs">{error}</span>
        <button onClick={onClose} className="px-4 py-1 border border-ui-800/60 text-ui-400 hover:text-ui-200 hover:bg-accent-900/40">Close</button>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APPS, WINDOW_SIZES } from "../../data/apps.js";
import { addToDesktop, onDesktop } from "../../files.js";
import { SystemContext } from "../../system.js";
import DesktopIcons from "./DesktopIcons.jsx";
import Window from "./Window.jsx";
import Taskbar from "./Taskbar.jsx";
import ResetDialog from "../ResetDialog.jsx";
import StartMenu from "./StartMenu.jsx";
import ContextMenu from "./ContextMenu.jsx";
import WindowSwitcher from "./WindowSwitcher.jsx";
import { snapRect } from "./drag.js";
import About from "../apps/About.jsx";
import ImageViewer from "../apps/ImageViewer.jsx";
import Files from "../apps/Files.jsx";
import NewsReader from "../apps/NewsReader.jsx";
import MusicPlayer from "../apps/MusicPlayer.jsx";
import Terminal from "../../terminal/Terminal.jsx";
import Kate from "../apps/Kate.jsx";
import Properties from "../apps/Properties.jsx";
import SystemInfo from "../apps/SystemInfo.jsx";

const MAX_Z = 8990;
const TASKBAR_HEIGHT = 48;

export default function Desktop({ shutdown, notify, openRef, session }) {
  const [windows, setWindows] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [switcher, setSwitcher] = useState(null);
  const [idle, setIdle] = useState(false);
  const [snapZone, setSnapZone] = useState(null);
  const zRef = useRef(1);
  const counter = useRef(0);
  const windowsRef = useRef(windows);
  windowsRef.current = windows;

  const nextZ = () => (zRef.current = Math.min(zRef.current + 1, MAX_Z));

  const update = useCallback((id, patch) => {
    setWindows((list) => list.map((w) => (w.id === id ? { ...w, ...(typeof patch === "function" ? patch(w) : patch) } : w)));
  }, []);

  const focus = useCallback(
    (id) => {
      setIdle(false);
      update(id, { z: nextZ(), minimized: false });
    },
    [update]
  );

  const openApp = useCallback((type, opts = {}) => {
    setMenuOpen(false);
    setContextMenu(null);
    setIdle(false);
    const multi = APPS[type]?.multi;
    const id = multi ? `${type}-${++counter.current}` : type;
    setWindows((list) => {
      if (!multi && list.some((w) => w.id === type)) {
        return list.map((w) => (w.id === type ? { ...w, opts: Object.keys(opts).length ? opts : w.opts, minimized: false, z: nextZ() } : w));
      }
      const size = WINDOW_SIZES[type] || WINDOW_SIZES.default;
      const offset = (list.length % 6) * 28;
      const rect = { top: 120 + offset, left: 160 + offset, ...size };
      return [...list, { id, type, opts, rect, z: nextZ(), minimized: false, maximized: false }];
    });
  }, []);

  const close = useCallback((id) => setWindows((list) => list.filter((w) => w.id !== id)), []);

  const guards = useRef({});
  const guardSetters = useRef({});
  const guardFor = useCallback((id) => (guardSetters.current[id] ??= (fn) => (guards.current[id] = fn)), []);

  const requestClose = (id) => {
    if (!guards.current[id]) return close(id);
    focus(id);
    guards.current[id](() => close(id));
  };

  const toggleMinimize = (id) =>
    setWindows((list) => list.map((w) => (w.id === id ? { ...w, minimized: !w.minimized, z: w.minimized ? nextZ() : w.z } : w)));

  const activate = (id) => {
    const w = windows.find((x) => x.id === id);
    if (w && !idle && !w.minimized && w.z === zRef.current) toggleMinimize(id);
    else focus(id);
  };

  const toggleMaximize = (id) =>
    update(id, (w) =>
      w.maximized
        ? { maximized: false, rect: w.prevRect }
        : { maximized: true, prevRect: w.rect, rect: { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight - TASKBAR_HEIGHT } }
    );

  const showSnapZone = (e) => {
    const rect = snapRect(e.clientX, e.clientY, TASKBAR_HEIGHT);
    setSnapZone((zone) => (zone?.left === rect?.left && zone?.width === rect?.width ? zone : rect));
  };

  const snap = (id, e) => {
    setSnapZone(null);
    const rect = snapRect(e.clientX, e.clientY, TASKBAR_HEIGHT);
    if (rect) update(id, (w) => ({ maximized: true, prevRect: w.maximized ? w.prevRect : w.rect, rect }));
  };

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e) => {
      if (!e.target.closest("[data-start-menu]")) setMenuOpen(false);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [menuOpen]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.ctrlKey && e.altKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        openApp("terminal");
      } else if (e.altKey && e.code === "Backquote") {
        e.preventDefault();
        const list = [...windowsRef.current].sort((a, b) => b.z - a.z);
        if (list.length < 2) return;
        setSwitcher((s) => {
          const items = s?.list ?? list;
          return { list: items, index: ((s?.index ?? 0) + (e.shiftKey ? -1 : 1) + items.length) % items.length };
        });
      }
    };
    const onKeyUp = (e) => {
      if (e.key === "Alt") setSwitcher((s) => (s && setTimeout(() => focus(s.list[s.index].id), 0), null));
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [openApp, focus]);

  useEffect(() => {
    if (openRef) openRef.current = openApp;
  }, [openApp, openRef]);

  const system = useMemo(() => ({ openApp, shutdown, notify, ...session }), [openApp, shutdown, notify, session]);

  const onPointerDown = (e) => {
    if (e.currentTarget.contains(e.target) && !e.target.closest("[data-window]")) setIdle(true);
  };

  const openMenu = (e, items) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, items });
  };

  const renderApp = (w) => {
    switch (w.type) {
      case "about": return <About />;
      case "news": return <NewsReader onExit={() => close(w.id)} />;
      case "viewer": return <ImageViewer key={w.opts.stamp} initial={w.opts.index ?? 0} onClose={() => close(w.id)} />;
      case "files": return <Files initialPath={w.opts.path} root={w.opts.root} />;
      case "music": return <MusicPlayer />;
      case "terminal": return <Terminal initialDir={w.opts.dir} initialCommand={w.opts.command} onClose={() => close(w.id)} />;
      case "kate": return <Kate onGuard={guardFor(w.id)} initialPath={w.opts.path} initialDir={w.opts.dir} root={w.opts.root} onClose={() => close(w.id)} />;
      case "properties": return <Properties initialPaths={w.opts.paths} root={w.opts.root} onClose={() => close(w.id)} />;
      case "sysinfo": return <SystemInfo />;
      default: return null;
    }
  };


  const topZ = idle ? null : Math.max(0, ...windows.filter((w) => !w.minimized).map((w) => w.z));

  return (
    <SystemContext.Provider value={system}>
      <div className="absolute inset-0 h-screen" onPointerDown={onPointerDown}>
        <DesktopIcons
          openMenu={(e, items) => {
            setMenuOpen(false);
            openMenu(e, items);
          }}
        />

        {snapZone && (
          <div className="absolute z-[9499] p-1.5 pointer-events-none animate-snap transition-all duration-150" style={snapZone} data-snap-zone>
            <div className="h-full bg-accent-600/25 border border-ui-400/70" />
          </div>
        )}

        {windows.map((w) => (
          <Window
            key={w.id}
            win={w}
            focused={w.z === topZ}
            app={APPS[w.type]}
            onFocus={() => (idle || w.z !== zRef.current) && focus(w.id)}
            onUpdate={(patch) => update(w.id, patch)}
            onDrop={(e) => snap(w.id, e)}
            onHover={showSnapZone}
            onMinimize={() => toggleMinimize(w.id)}
            onMaximize={() => toggleMaximize(w.id)}
            onClose={() => requestClose(w.id)}
          >
            {renderApp(w)}
          </Window>
        ))}
      </div>

      <Taskbar windows={windows} idle={idle} onToggle={activate} onStart={() => setMenuOpen((o) => !o)} />

      {menuOpen && (
        <StartMenu
          user={session.user}
          openApp={openApp}
          onClose={() => setMenuOpen(false)}
          onContext={(e, entry) =>
            openMenu(e, [{ label: "Add to Desktop", disabled: onDesktop(session.user, entry), action: () => addToDesktop(session.user, entry) }])
          }
          onReset={() => setResetting(true)}
          onPower={(id) => (id === "poweroff" ? shutdown() : session[id]())}
        />
      )}
      {contextMenu && <ContextMenu {...contextMenu} onClose={() => setContextMenu(null)} />}
      {resetting && <ResetDialog onCancel={() => setResetting(false)} />}
      {switcher && <WindowSwitcher windows={switcher.list} index={switcher.index} />}
    </SystemContext.Provider>
  );
}

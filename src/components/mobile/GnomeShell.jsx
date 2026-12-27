import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APPS } from "../../data/apps.js";
import { SystemContext } from "../../system.js";
import StatusMenu from "./StatusMenu.jsx";
import HomeScreen from "./HomeScreen.jsx";
import ResetDialog from "../ResetDialog.jsx";
import { findFiles, menuEntries } from "../../menu.js";
import AppStage from "./AppStage.jsx";
import useStageSize from "../../hooks/useStageSize.js";
import About from "../apps/About.jsx";
import NewsReader from "../apps/NewsReader.jsx";
import Files from "../apps/Files.jsx";
import ImageViewer from "../apps/ImageViewer.jsx";
import MusicPlayer from "../apps/MusicPlayer.jsx";
import Terminal from "../../terminal/Terminal.jsx";
import SystemInfo from "../apps/SystemInfo.jsx";
import Kate from "../apps/Kate.jsx";
import config from "../../../site.config.js";

const AppBody = memo(function AppBody({ app, onRemove, setGuard }) {
  const { key, type, opts } = app;
  const close = useCallback(() => onRemove(key), [onRemove, key]);
  const guard = useCallback((fn) => setGuard(key, fn), [setGuard, key]);

  switch (type) {
    case "about": return <About compact />;
    case "news": return <NewsReader onExit={close} />;
    case "files": return <Files compact initialPath={opts.path} root={opts.root} />;
    case "viewer": return <ImageViewer key={opts.stamp} compact initial={opts.index ?? 0} onClose={close} />;
    case "music": return <MusicPlayer compact />;
    case "terminal": return <Terminal compact initialDir={opts.dir} initialCommand={opts.command} onClose={close} />;
    case "kate": return <Kate compact onGuard={guard} initialPath={opts.path} initialDir={opts.dir} root={opts.root} onClose={close} />;
    case "sysinfo": return <SystemInfo compact />;
    default: return null;
  }
});

const sameOpts = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export default function GnomeShell({ shutdown, notify, openRef, session }) {
  const [apps, setApps] = useState([]);
  const [active, setActive] = useState(null);
  const [under, setUnder] = useState(null);
  const [anim, setAnim] = useState(null);
  const [overview, setOverview] = useState(false);
  const [rise, setRise] = useState(false);
  const [card, setCard] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [resetting, setResetting] = useState(false);
  const { keyboard } = useStageSize();

  const now = useRef({});
  now.current = { apps, active, anim, overview };
  const counter = useRef(0);
  const guards = useRef({});
  const setGuard = useCallback((key, fn) => (guards.current[key] = fn), []);

  const drop = useCallback((key) => {
    delete guards.current[key];
    setApps((list) => list.filter((a) => a.key !== key));
  }, []);

  const animate = useCallback(
    (next) => {
      const { anim: running } = now.current;
      if (running?.remove && running.key !== next?.key) drop(running.key);
      setAnim(next);
    },
    [drop]
  );

  const leaveApp = useCallback(() => {
    document.activeElement?.blur();
    const { apps: list, active: key } = now.current;
    const i = list.findIndex((a) => a.key === key);
    if (i >= 0) setCard(i);
  }, []);

  const goHome = useCallback(
    (remove = false) => {
      const { active: key } = now.current;
      leaveApp();
      setOverview(false);
      setDragging(false);
      if (key) animate({ key, kind: "out", remove });
      setActive(null);
    },
    [animate, leaveApp]
  );

  const show = useCallback(
    (key, animated) => {
      const { active: from } = now.current;
      if (from && from !== key) leaveApp();
      setOverview(false);
      if (key === from) return;
      setUnder(from);
      if (animated) animate({ key, kind: "in" });
      setActive(key);
    },
    [animate, leaveApp]
  );

  const open = useCallback(
    (type, { stamp, ...rest } = {}) => {
      const opts = type === "viewer" ? { ...rest, stamp } : rest;
      const { apps: list, anim: moving } = now.current;
      const running = list.find((a) => a.type === type && sameOpts(a.opts, opts) && !(moving?.remove && moving.key === a.key));
      if (running) return show(running.key, true);
      const app = { type, opts, label: APPS[type].label, icon: APPS[type].icon, key: `${type}-${++counter.current}` };
      const old = APPS[type].multi ? null : list.find((a) => a.type === type);
      setApps((all) => [...all.filter((a) => a !== old), app]);
      show(app.key, true);
    },
    [show]
  );

  const remove = useCallback(
    (key) => {
      const { active: current, apps: list } = now.current;
      const folder = list.find((a) => a.key === key)?.type === "viewer" && list.findLast((a) => a.type === "files");
      if (current === key && !folder) return goHome(true);
      if (folder) show(folder.key, false);
      drop(key);
    },
    [drop, goHome, show]
  );

  useEffect(() => {
    if (openRef) openRef.current = open;
  }, [open, openRef]);

  useEffect(() => {
    if (card > 0 && card >= apps.length) setCard(Math.max(0, apps.length - 1));
    if (overview && !apps.length) setOverview(false);
  }, [apps.length, card, overview]);

  const openOverview = () => {
    if (!apps.length) return;
    leaveApp();
    setRise(!active);
    setActive(null);
    setOverview(true);
  };

  const onAnimationEnd = (key) => {
    setRise(false);
    if (anim?.key !== key) return;
    animate(null);
    setUnder(null);
    if (anim.remove) drop(key);
  };

  const closeCard = (key, slideAway, cancel) => {
    const guard = guards.current[key];
    if (!guard) return slideAway(() => drop(key));
    cancel();
    show(key, false);
    guard(() => remove(key));
  };

  const swipeClose = (key, slideAway) => {
    const guard = guards.current[key];
    if (guard) {
      guard(() => remove(key));
      return false;
    }
    slideAway(() => {
      leaveApp();
      setActive(null);
      drop(key);
    });
    return true;
  };

  const system = useMemo(() => ({ openApp: open, shutdown, notify, ...session }), [open, shutdown, notify, session]);

  const entries = menuEntries(session.user, open, () => setResetting(true));

  return (
    <SystemContext.Provider value={system}>
      <div className="fixed top-0 left-0 w-full h-8 flex items-center justify-between px-4 before:absolute before:inset-0 before:-z-10 before:bg-surface/80 before:backdrop-blur-md border-b border-ui-900/20 z-[9998] font-mono text-sm text-white/70">
        <span className="text-ui-400 text-sm">{config.name}</span>
        <StatusMenu user={session.user} buttons={entries.filter((e) => e.category === "system")} onPower={(id) => (id === "poweroff" ? shutdown() : session[id]())} />
      </div>

      <HomeScreen entries={entries} find={(search) => findFiles(system, search)} hidden={overview || dragging} />

      <AppStage
        apps={apps}
        active={active}
        under={under}
        anim={anim}
        overview={overview}
        card={card}
        rise={rise}
        keyboard={keyboard}
        onAnimationEnd={onAnimationEnd}
        onHome={() => goHome()}
        onOverview={openOverview}
        onShow={(key) => show(key, false)}
        onClose={closeCard}
        onCard={setCard}
        onSwipeClose={swipeClose}
        onDragging={setDragging}
        renderApp={(app) => <AppBody app={app} onRemove={remove} setGuard={setGuard} />}
      />
      {resetting && <ResetDialog onCancel={() => setResetting(false)} />}
    </SystemContext.Provider>
  );
}

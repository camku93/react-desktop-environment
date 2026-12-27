import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useIsTouch from "./hooks/useIsTouch.js";
import CrtOverlay from "./components/CrtOverlay.jsx";
import Desktop from "./components/desktop/Desktop.jsx";
import GnomeShell from "./components/mobile/GnomeShell.jsx";
import ShutdownScreen from "./components/ShutdownScreen.jsx";
import BootScreen from "./components/BootScreen.jsx";
import Notifications from "./components/Notifications.jsx";
import Greeter from "./components/Greeter.jsx";
import { currentUser } from "./login.js";
import { bootOnLoad, markBooted, reboot as restart } from "./boot.js";
import { music } from "./music.js";
import { unreadCount } from "./data/feeds.js";

export default function App() {
  const touch = useIsTouch();
  const [power, setPower] = useState(bootOnLoad ? "booting" : "on");
  const [user] = useState(currentUser);
  const [toasts, setToasts] = useState([]);
  const nextToast = useRef(0);
  const shellRef = useRef(null);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const notify = useCallback(
    (toast) => {
      const id = nextToast.current++;
      setToasts((list) => [...list.slice(-3), { ...toast, id }]);
      setTimeout(() => dismiss(id), toast.timeout ?? 5000);
    },
    [dismiss]
  );

  const shutdown = useCallback(() => {
    music.stop();
    setToasts([]);
    setPower("halting");
  }, []);

  const reboot = useCallback(() => {
    music.stop();
    restart();
  }, []);

  const logout = useCallback(() => {
    music.stop();
    setToasts([]);
    setPower("login");
  }, []);

  const session = useMemo(() => ({ user, logout, reboot }), [user, logout, reboot]);

  const login = () => {
    setPower("on");
    welcome();
  };

  useEffect(() => {
    if (power !== "halting") return;
    const id = setTimeout(() => setPower("off"), 600);
    return () => clearTimeout(id);
  }, [power]);

  useEffect(() => music.onTrackStart((song) => notify({ title: "Now Playing", body: `${song.title} — ${song.artist}`, timeout: 3500 })), [notify]);

  const welcome = useCallback(() => {
    setTimeout(() => {
      const unread = unreadCount();
      if (unread) {
        notify({
          title: "RSS News",
          body: `${unread} unread news item${unread === 1 ? "" : "s"}. Click to read.`,
          onClick: () => shellRef.current?.("news"),
          timeout: 8000,
        });
      }
    }, 600);
  }, [notify]);

  const finishBoot = useCallback(() => {
    markBooted();
    setPower("on");
    welcome();
  }, [welcome]);

  const Shell = touch ? GnomeShell : Desktop;

  return (
    <>
      <CrtOverlay touch={touch} />
      {(power === "on" || power === "halting") && (
        <Shell key={power} shutdown={shutdown} notify={notify} openRef={shellRef} session={session} />
      )}
      {power === "booting" && <BootScreen user={currentUser()} onDone={finishBoot} />}
      {power === "login" && <Greeter onLogin={login} onReboot={reboot} onPowerOff={() => setPower("off")} />}
      {power === "on" && !touch && <Notifications items={toasts} onDismiss={dismiss} mobile={touch} />}
      {power === "off" && <ShutdownScreen />}
    </>
  );
}

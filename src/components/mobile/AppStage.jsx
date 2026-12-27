import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import GnomeWindow from "./GnomeWindow.jsx";

const SETTLE = 280;
const CARD = 0.76;
const GAP = 16;
const EDGE = 120;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function canSwipeFrom(target) {
  if (!target.closest("[data-card], [data-home]") || target.closest('input[type="range"]')) return false;
  for (let el = target; el && el !== document.body; el = el.parentElement) {
    const more = el.scrollHeight - el.clientHeight - el.scrollTop > 1;
    if (more && /auto|scroll/.test(getComputedStyle(el).overflowY)) return false;
  }
  return true;
}

export default function AppStage({ apps, active, under, anim, overview, card, rise, keyboard, onAnimationEnd, onHome, onOverview, onShow, onClose, onCard, onSwipeClose, onDragging, renderApp }) {
  const stage = useRef(null);
  const drag = useRef(null);
  const timer = useRef(0);
  const moved = useRef(false);
  const [busy, setBusy] = useState(false);

  const activeIndex = apps.findIndex((a) => a.key === active);
  const position = overview || activeIndex < 0 ? card : activeIndex;

  const lifted = useRef({ key: null, y: 0 });

  const place = (p, s) => {
    const size = 1 - (1 - CARD) * p;
    stage.current.querySelectorAll("[data-card]").forEach((el, i) => {
      const from = i - s;
      const y = (el.dataset.card === lifted.current.key ? lifted.current.y : 0) - 14 * p;
      el.style.transform = p || from ? `translate3d(calc(${from * size * 100}% + ${from * GAP}px), ${y}px, 0) scale(${size})` : "";
    });
    const dim = stage.current.querySelector(".phone-dim");
    if (dim) dim.style.opacity = p * 0.45;
  };

  const lift = (key, y) => {
    lifted.current = { key, y };
    place(1, card);
  };

  const hold = () => {
    stage.current.dataset.dragging = "";
  };

  const release = () => {
    delete stage.current.dataset.dragging;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setBusy(false);
      onDragging(false);
    }, SETTLE);
  };

  const settle = () => {
    setBusy(true);
    release();
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  useLayoutEffect(() => {
    if ("dragging" in stage.current.dataset) return;
    if (!overview) lifted.current = { key: null, y: 0 };
    place(overview ? 1 : 0, position);
  });

  const showCard = (key) => {
    settle();
    onShow(key);
  };

  const start = (y, at) => {
    moved.current = false;
    drag.current = { y, at };
  };

  const move = (y) => {
    const d = drag.current;
    if (!d) return;
    const dy = d.y - y;
    if (!moved.current && Math.abs(dy) < 6) return;
    if (!moved.current) {
      moved.current = true;
      if (active) {
        clearTimeout(timer.current);
        hold();
        setBusy(true);
        onDragging(true);
      }
    }
    if (active) place(clamp(dy / (window.innerHeight * 0.4), 0, 1), position);
  };

  const end = (y, at) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !moved.current) return;
    const dy = d.y - y;
    const flick = dy > 30 && dy / (at - d.at) > 0.5;
    if (!active) return dy > 40 && (overview ? onHome() : onOverview());
    settle();
    if (flick || dy > window.innerHeight * 0.12) onOverview();
    else place(0, position);
  };

  const cancel = () => {
    drag.current = null;
    if (!active || !moved.current) return;
    settle();
    place(0, position);
  };

  const bar = {
    onPointerDown: (e) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      start(e.clientY, e.timeStamp);
    },
    onPointerMove: (e) => move(e.clientY),
    onPointerUp: (e) => end(e.clientY, e.timeStamp),
    onPointerCancel: cancel,
    onClick: () => {
      if (moved.current) return (moved.current = false);
      if (overview) return onHome();
      if (active) {
        settle();
        onDragging(true);
      }
      onOverview();
    },
  };

  const gesture = useRef(null);
  gesture.current = { start, move, end, cancel, enabled: !overview && !keyboard };

  useEffect(() => {
    let touch = null;
    const onStart = (e) => {
      const { clientX: x, clientY: y } = e.touches[0];
      const ready = gesture.current.enabled && e.touches.length === 1 && y > window.innerHeight - EDGE && canSwipeFrom(e.target);
      touch = ready ? { x, y, at: e.timeStamp, claimed: false } : null;
    };
    const onMove = (e) => {
      if (!touch) return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (!touch.claimed) {
        const dy = touch.y - y;
        if (Math.hypot(x - touch.x, dy) < 8) return;
        if (dy <= Math.abs(x - touch.x) || !e.cancelable) return (touch = null);
        touch.claimed = true;
        gesture.current.start(touch.y, touch.at);
      }
      e.preventDefault();
      touch.last = y;
      gesture.current.move(y);
    };
    const onEnd = (e) => {
      if (touch?.claimed) e.type === "touchend" ? gesture.current.end(touch.last, e.timeStamp) : gesture.current.cancel();
      touch = null;
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  const cardAt = (x, y) => {
    const step = window.innerWidth * CARD + GAP;
    const offset = (x - window.innerWidth / 2) / step;
    const index = Math.round(card + offset);
    const onCardX = Math.abs(card + offset - index) * step <= (window.innerWidth * CARD) / 2;
    const height = window.innerHeight - 32;
    const top = 32 + (height * (1 - CARD)) / 2 - 14;
    return onCardX && y > top && y < top + height * CARD + 44 ? apps[index] : null;
  };

  const cards = {
    onPointerDown: (e) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      const app = cardAt(e.clientX, e.clientY);
      drag.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, app };
    },
    onPointerMove: (e) => {
      const d = drag.current;
      if (!d) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.axis) {
        if (Math.hypot(dx, dy) < 8) return;
        d.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        clearTimeout(timer.current);
        hold();
      }
      if (d.axis === "x") place(1, clamp(card - dx / (window.innerWidth * CARD + GAP), -0.3, apps.length - 0.7));
      else if (d.app) lift(d.app.key, dy < 0 ? dy : dy * 0.2);
    },
    onPointerUp: (e) => {
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      if (!d.axis) return d.app ? showCard(d.app.key) : onHome();
      release();
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      const time = e.timeStamp - d.at;
      if (d.axis === "x") {
        const step = Math.abs(dx) > 60 || Math.abs(dx) / time > 0.4 ? -Math.sign(dx) : 0;
        const next = clamp(card + step, 0, Math.max(0, apps.length - 1));
        place(1, next);
        return onCard(next);
      }
      if (!d.app) return;
      if (dy < -120 || (dy < -30 && -dy / time > 0.5)) {
        onClose(d.app.key, (done) => {
          lift(d.app.key, -window.innerHeight);
          setTimeout(done, 200);
        }, () => {
          lift(null, 0);
          settle();
        });
      } else lift(null, 0);
    },
    onPointerCancel: () => {
      const d = drag.current;
      drag.current = null;
      if (d?.axis) release();
      lift(null, 0);
    },
  };

  const layerOf = (key) => (key === anim?.key ? 9503 : key === active ? 9502 : 9501);

  return createPortal(
    <div ref={stage} className={`phone-stage ${busy || (overview && !rise) ? "is-moving" : ""} ${busy || overview ? "has-cards" : ""}`}>
      {(overview || busy) && <div className="phone-dim fixed inset-0 z-[9499] bg-black" />}
      {apps.map((app, i) => {
        const near = Math.abs(i - position) <= 2;
        const animation =
          app.key === anim?.key ? (anim.kind === "in" ? "animate-slide-up" : "animate-slide-down") : overview && rise ? "animate-slide-up" : "";
        return (
          <GnomeWindow
            key={app.key}
            app={app}
            layer={layerOf(app.key)}
            shown={app.key === active || app.key === under || app.key === anim?.key || ((overview || busy) && near)}
            active={app.key === active}
            animation={animation}
            padded={!keyboard}
            onAnimationEnd={() => onAnimationEnd(app.key)}
            onBack={onHome}
            onSwipeClose={(slideAway) => onSwipeClose(app.key, slideAway)}
          >
            {renderApp(app, app.key === active)}
          </GnomeWindow>
        );
      })}
      {overview && (
        <div className="fixed inset-x-0 top-8 bottom-0 z-[9510] touch-none flex items-center justify-center font-mono text-ui-300" {...cards}>
          {!apps.length && "No open apps"}
        </div>
      )}
      {!keyboard && (
        <button
          type="button"
          aria-label={overview ? "Home" : "Open apps"}
          className="fixed inset-x-0 bottom-0 z-[9600] h-9 flex items-center justify-center touch-none"
          {...bar}
        >
          <span className="w-30 h-[5px] rounded-full bg-accent-300" />
        </button>
      )}
    </div>,
    document.body,
  );
}

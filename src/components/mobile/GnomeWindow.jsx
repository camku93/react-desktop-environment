import { useRef } from "react";
import Icon from "../Icon.jsx";

const THRESHOLD = 80;

export default function GnomeWindow({ app, layer, shown, active, animation, padded, onAnimationEnd, onBack, onSwipeClose, children }) {
  const winRef = useRef(null);
  const drag = useRef(null);

  const setStyle = (transform, opacity, transition) => {
    const s = winRef.current.style;
    s.transform = transform;
    s.opacity = opacity;
    s.transition = transition;
  };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
    winRef.current.style.transition = "none";
  };

  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.y;
    if (Math.abs(dy) <= Math.abs(e.clientX - d.x)) return;
    d.moved = true;
    setStyle(`translateY(${dy > 0 ? dy : dy * 0.2}px)`, dy > 0 ? String(Math.max(0, 1 - dy / 300)) : "1", "none");
  };

  const settle = () => setStyle("", "", "transform 0.25s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s ease");

  const onPointerUp = (e) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (!d.moved || e.clientY - d.y < THRESHOLD) return settle();
    const slideAway = (done) => {
      setStyle("translateY(100%)", "0", "transform 0.2s ease, opacity 0.2s ease");
      setTimeout(done, 200);
    };
    if (!onSwipeClose(slideAway)) settle();
  };

  const onPointerCancel = () => {
    drag.current = null;
    settle();
  };

  return (
    <div
      data-card={app.key}
      className="phone-card fixed inset-x-0 bottom-0 top-8"
      style={{ zIndex: layer, visibility: shown ? "visible" : "hidden" }}
    >
      <div
        ref={winRef}
        inert={!active}
        onAnimationEnd={(e) => e.target === e.currentTarget && onAnimationEnd()}
        className={`phone-window h-full flex flex-col overflow-hidden bg-surface/90 backdrop-blur-lg ${padded ? "pb-9" : ""} ${animation}`}
      >
        <div
          className="flex items-center gap-3 px-4 py-3 bg-ui-950/70 border-b border-ui-900/40 shrink-0 touch-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
        >
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onBack}
            className="flex items-center gap-1 text-ui-400 active:text-ui-100 transition font-mono text-sm"
          >
            <i className="fas fa-chevron-left text-xs" />
            <span>Back</span>
          </button>
          <span className="text-ui-300 font-mono text-sm flex-1 text-center pr-10">{app.label}</span>
        </div>
        <div className="phone-text flex-1 min-h-0 overflow-y-auto p-4 font-mono text-sm text-ui-300">{children}</div>
      </div>
      <div className="phone-card-label absolute top-full inset-x-0 pt-4 flex items-center justify-center gap-2 font-mono text-lg text-ui-200" aria-hidden="true">
        <Icon icon={app.icon} size="1.5rem" />
        {app.label}
      </div>
    </div>
  );
}

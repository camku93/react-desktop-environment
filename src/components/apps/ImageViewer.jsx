import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PHOTOS } from "../../data/photos.js";

const ZOOMS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];
const SMALLEST = 0.05;
const LARGEST = 8;

export default function ImageViewer({ initial = 0, compact = false, onClose }) {
  const [index, setIndex] = useState(initial);
  const [zoom, setZoom] = useState(null);
  const [barHidden, setBarHidden] = useState(false);
  const rootRef = useRef(null);
  const touch = useRef(null);
  const stageRef = useRef(null);
  const imageRef = useRef(null);
  const anchor = useRef(null);
  const pan = useRef(null);

  const count = PHOTOS.length;
  const photo = PHOTOS[index];

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
  }, []);

  const go = (i) => {
    setIndex(((i % count) + count) % count);
    setZoom(null);
  };

  const shownZoom = () => zoom ?? (imageRef.current?.clientWidth || photo.width) / photo.width;

  const onWheel = (e) => {
    e.preventDefault();
    const from = shownZoom();
    const next = Math.min(LARGEST, Math.max(SMALLEST, from * Math.exp(-Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 100) * 0.0015)));
    if (next === from) return;
    const r = imageRef.current.getBoundingClientRect();
    anchor.current = { x: e.clientX, y: e.clientY, u: (e.clientX - r.left) / r.width, v: (e.clientY - r.top) / r.height };
    setZoom(next);
  };
  const wheel = useRef(null);
  wheel.current = onWheel;

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const listen = (e) => wheel.current(e);
    stage.addEventListener("wheel", listen, { passive: false });
    return () => stage.removeEventListener("wheel", listen);
  }, []);

  useLayoutEffect(() => {
    const a = anchor.current;
    anchor.current = null;
    if (!a || zoom === null) return;
    const r = imageRef.current.getBoundingClientRect();
    stageRef.current.scrollLeft += r.left + a.u * r.width - a.x;
    stageRef.current.scrollTop += r.top + a.v * r.height - a.y;
  }, [zoom]);

  const startPan = (e) => {
    if (compact || e.button !== 0) return;
    const stage = stageRef.current;
    pan.current = { x: e.clientX, y: e.clientY, left: stage.scrollLeft, top: stage.scrollTop, moved: false };
    const move = (ev) => {
      const p = pan.current;
      if (Math.hypot(ev.clientX - p.x, ev.clientY - p.y) > 4) p.moved = true;
      if (!p.moved) return;
      stage.scrollLeft = p.left + p.x - ev.clientX;
      stage.scrollTop = p.top + p.y - ev.clientY;
    };
    const stop = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", stop);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", stop);
  };

  const stepZoom = (dir) => {
    const cur = shownZoom();
    const next = dir > 0 ? ZOOMS.find((z) => z > cur + 0.001) : [...ZOOMS].reverse().find((z) => z < cur - 0.001);
    if (next) setZoom(next);
  };

  const onKeyDown = (e) => {
    const k = e.key;
    let handled = true;
    if (k === "ArrowRight" || k === "l" || k === "n" || k === " ") go(index + 1);
    else if (k === "ArrowLeft" || k === "h" || k === "p" || k === "Backspace") go(index - 1);
    else if (k === "g" || k === "Home") go(0);
    else if (k === "G" || k === "End") go(count - 1);
    else if (k === "+" || k === "=") stepZoom(1);
    else if (k === "-") stepZoom(-1);
    else if (k === "0") setZoom(null);
    else if (k === "b") setBarHidden((v) => !v);
    else if (k === "Enter" || k === "Escape" || k === "q") onClose();
    else handled = false;
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const onTouchStart = (e) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e) => {
    if (!touch.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touch.current.x;
    const dy = t.clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(index + (dx < 0 ? 1 : -1));
    else if (dy > 80) onClose();
  };

  const onImageClick = (e) => {
    if (compact) return setBarHidden((v) => !v);
    if (pan.current?.moved) return;
    const r = e.currentTarget.getBoundingClientRect();
    go(index + (e.clientX - r.left < r.width / 2 ? -1 : 1));
  };

  const bar = (left, right) =>
    !barHidden && (
      <div className="shrink-0 flex justify-between gap-3 px-2 py-0.5 bg-ui-950 text-ui-300 font-mono text-xs border-t border-ui-900/60 whitespace-pre">
        <span className="truncate">{left}</span>
        <span className="shrink-0 text-ui-400">{right}</span>
      </div>
    );

  const zoomLabel = zoom === null ? "fit" : `${Math.round(zoom * 100)}%`;

  if (!count) return <div className="p-2 font-mono text-sm text-ui-500">No photos yet.</div>;

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onMouseDown={() => rootRef.current?.focus({ preventScroll: true })}
      className={`relative flex flex-col h-full min-h-0 flex-1 ${compact ? "" : "bg-black"} outline-none select-none`}
    >
      <div
        className={`relative flex-1 min-h-0 ${zoom === null ? "flex items-center justify-center overflow-hidden" : "flex overflow-auto term-scroll"}`}
        ref={stageRef}
        onMouseDown={startPan}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <img
          ref={imageRef}
          key={photo.src}
          src={photo.src}
          alt={photo.file}
          draggable={false}
          onClick={onImageClick}
          className={zoom === null ? "max-w-full max-h-full object-contain" : "max-w-none m-auto shrink-0 block"}
          style={zoom === null ? undefined : { width: photo.width * zoom, height: photo.height * zoom }}
        />
        {compact && (
          <button
            onClick={onClose}
            className="absolute top-2 right-2 w-9 h-9 flex items-center justify-center bg-black/60 text-ui-200 border border-ui-800/60"
            aria-label="Close"
          >
            <i className="fas fa-xmark" />
          </button>
        )}
      </div>
      {bar(photo.path, `${photo.width}x${photo.height}  ${zoomLabel}  ${index + 1}/${count}`)}
    </div>
  );
}

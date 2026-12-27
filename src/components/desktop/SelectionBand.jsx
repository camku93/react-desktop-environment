import { createPortal } from "react-dom";

export default function SelectionBand({ band, floating = false }) {
  if (!band) return null;
  const { left, top, right, bottom } = band;
  const box = (
    <div
      className={`${floating ? "fixed z-[9600]" : "absolute"} pointer-events-none border border-ui-400/70 bg-accent-500/20`}
      style={{ left, top, width: right - left, height: bottom - top }}
    />
  );
  return floating ? createPortal(box, document.body) : box;
}

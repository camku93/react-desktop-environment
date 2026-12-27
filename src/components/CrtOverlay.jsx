import config from "../../site.config.js";
import Wallpaper from "./Wallpaper.jsx";
import useStageSize from "../hooks/useStageSize.js";

const LAYERS = [
  "z-[9000] bg-[repeating-linear-gradient(to_bottom,--alpha(var(--color-ui-500)/7%)_0px,--alpha(var(--color-ui-500)/7%)_1px,transparent_1px,transparent_3px)]",
  "z-[9001] bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_4px,rgba(0,0,0,0.18)_4px,rgba(0,0,0,0.18)_6px)]",
  "z-[9002] shadow-[inset_0_0_180px_rgba(0,0,0,0.85)]",
  "z-[9003] opacity-[0.04] bg-[radial-gradient(ellipse_at_50%_50%,--alpha(var(--color-ui-500)/12%),transparent_70%)]",
  "z-[9005] opacity-10 bg-[radial-gradient(circle,rgba(255,255,255,0.06),transparent_80%)]",
];

export default function CrtOverlay({ touch }) {
  const { h: height } = useStageSize();
  const fixedSize = touch ? { height, bottom: "auto" } : undefined;

  return (
    <>
      <Wallpaper style={fixedSize ?? { bottom: 48 }} />
      {config.effects && (
        <>
          {LAYERS.map((cls) => (
            <div key={cls} className={`pointer-events-none fixed inset-0 ${cls}`} style={fixedSize} />
          ))}
          <div className="pointer-events-none fixed inset-0 z-[9004] overflow-hidden" style={fixedSize}>
            <div className="scanbar absolute left-0 w-full h-8 animate-scanbar bg-[linear-gradient(to_bottom,transparent,--alpha(var(--color-ui-500)/4%)_40%,--alpha(var(--color-ui-500)/7%)_50%,--alpha(var(--color-ui-500)/4%)_60%,transparent)]" />
          </div>
        </>
      )}
    </>
  );
}

import { useEffect, useRef } from "react";
import config from "../../site.config.js";

function Noise() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const draw = () => {
      canvas.width = Math.ceil(canvas.clientWidth / 2);
      canvas.height = Math.ceil(canvas.clientHeight / 2);
      const noise = ctx.createImageData(canvas.width, canvas.height);
      for (let i = 0; i < noise.data.length; i += 4) {
        noise.data.fill(140 + Math.random() * 40, i, i + 3);
        noise.data[i + 3] = 8 + Math.random() * 16;
      }
      ctx.putImageData(noise, 0, 0);
    };
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  return <canvas ref={ref} className="absolute inset-0 w-full h-full" />;
}

export default function Wallpaper({ style }) {
  return (
    <div className="fixed inset-x-0 top-0 pointer-events-none overflow-hidden bg-surface" style={style}>
      {config.wallpaper ? <img src={config.wallpaper} alt="" className="w-full h-full object-cover" /> : <div className="wallpaper" />}
      {config.effects && <Noise />}
    </div>
  );
}

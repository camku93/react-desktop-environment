import { useEffect, useState } from "react";

export default function useStageSize() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight, keyboard: false }));

  useEffect(() => {
    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setSize((s) => {
        if (s.w !== w || h > s.h) return { w, h, keyboard: false };
        const keyboard = h < s.h * 0.8;
        return keyboard === s.keyboard ? s : { ...s, keyboard };
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return size;
}

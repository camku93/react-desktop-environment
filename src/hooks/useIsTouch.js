import { useEffect, useState } from "react";

const QUERY = "(hover: none) and (pointer: coarse)";

export default function useIsTouch() {
  const [touch, setTouch] = useState(() => window.matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const onChange = (e) => setTouch(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return touch;
}

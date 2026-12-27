import { useEffect, useState } from "react";

export default function ShutdownScreen() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[99999] bg-black flex flex-col items-center justify-center transition-opacity duration-[600ms] ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <button
        onClick={() => location.reload()}
        className="font-mono text-[length:calc(0.85rem*var(--type-scale))] tracking-[0.1em] text-ui-500 border border-ui-800/60 bg-accent-900/15 px-8 py-2.5 shadow-[0_0_16px_rgba(0,0,0,0.5)] transition-[background,box-shadow] duration-200 hover:bg-accent-900/40 hover:shadow-[0_0_24px_rgba(0,0,0,0.5)]"
      >
        ⏻ POWER ON
      </button>
    </div>
  );
}

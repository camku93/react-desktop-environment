import { useEffect, useRef, useState } from "react";
import config from "../../site.config.js";
import { getNode } from "../terminal/shell.js";

const FALLBACK = [" * Mounting /proc ... [ ok ]", " * Starting sshd ... [ ok ]", " * Starting NetworkManager ... [ ok ]"];

export default function BootScreen({ user, onDone }) {
  const [log] = useState(() => {
    const text = getNode("/var/log/rc.log")?.content;
    const lines = text ? text.split("\n").filter((l) => l.trim()) : FALLBACK;
    return [...lines, "", `${config.os} ${config.hostname} tty1`, "", ...(user ? [`${config.hostname} login: ${user} (automatic login)`] : [])];
  });
  const [count, setCount] = useState(0);
  const [fading, setFading] = useState(false);
  const bottomRef = useRef(null);
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    setFading(true);
    setTimeout(onDone, 400);
  };

  useEffect(() => {
    if (count >= log.length) {
      const id = setTimeout(finish, 500);
      return () => clearTimeout(id);
    }
    const id = setTimeout(() => setCount((c) => c + 1), count < 3 ? 160 : 45);
    return () => clearTimeout(id);
  }, [count, log.length]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [count]);

  useEffect(() => {
    const skip = () => finish();
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, []);

  return (
    <div
      onClick={finish}
      className={`fixed inset-0 z-[99990] bg-black font-mono text-xs sm:text-sm text-ui-300 p-4 overflow-hidden transition-opacity duration-400 cursor-default ${
        fading ? "opacity-0" : "opacity-100"
      }`}
    >
      {log.slice(0, count).map((line, i) => {
        const ok = line.endsWith("[ ok ]");
        return (
          <div key={i} className="whitespace-pre-wrap">
            {ok ? (
              <>
                <span className="text-green-400"> *</span>
                {line.replace(/^\s*\*/, "").replace(/\[ ok \]$/, "")}
                <span className="text-ui-500">[ </span>
                <span className="text-green-400">ok</span>
                <span className="text-ui-500"> ]</span>
              </>
            ) : (
              line
            )}
          </div>
        );
      })}
      <div ref={bottomRef} className="h-4" />
      <div className="fixed bottom-3 right-4 text-ui-700 text-xs">press any key to skip</div>
    </div>
  );
}

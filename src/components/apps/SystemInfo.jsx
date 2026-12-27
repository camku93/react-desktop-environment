import { Fragment, useEffect, useReducer } from "react";
import { systemInfo } from "../../terminal/sysinfo.js";
import Section from "../Section.jsx";

const HARDWARE = ["CPU", "GPU", "Memory", "Disk (/)"];
const NETWORK = ["Local IP"];

const sections = (labels) =>
  [
    ["System", labels.filter((l) => !HARDWARE.includes(l) && !NETWORK.includes(l))],
    ["Hardware", labels.filter((l) => HARDWARE.includes(l))],
    ["Network", labels.filter((l) => NETWORK.includes(l))],
  ].filter(([, list]) => list.length);

export default function SystemInfo({ compact = false }) {
  const [, refresh] = useReducer((n) => n + 1, 0);
  const info = Object.fromEntries(systemInfo());

  useEffect(() => {
    const timer = setInterval(refresh, 30000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className={`flex-1 min-h-0 overflow-y-auto term-scroll font-mono text-ui-300 space-y-2 ${compact ? "text-xs" : "text-sm"}`}>
      {sections(Object.keys(info)).map(([title, labels]) => (
        <Section key={title} title={title}>
          <div className={`grid leading-relaxed ${compact ? "grid-cols-[17ch_1fr]" : "grid-cols-[10.5rem_1fr]"}`}>
            {labels.map((label) => (
              <Fragment key={label}>
                <span className="text-ui-500">{label}</span>
                <span>{info[label]}</span>
              </Fragment>
            ))}
          </div>
        </Section>
      ))}
    </div>
  );
}

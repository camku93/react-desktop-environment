import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import readme from "../../../README.md?raw";

const components = {
  img: () => null,
  a: ({ href, children }) =>
    /^https?:/.test(href) ? (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    ) : (
      children
    ),
};

export default function About({ compact = false }) {
  return (
    <div className={`readme ${compact ? "" : "flex-1 min-h-0 overflow-y-auto term-scroll pr-2"}`}>
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {readme}
      </Markdown>
    </div>
  );
}

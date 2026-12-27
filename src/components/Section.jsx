export default function Section({ title, compact, children }) {
  return (
    <div className={`border border-ui-900/50 ${compact ? "p-3 rounded" : "p-2"}`}>
      <div className="text-ui-300 font-bold mb-1">{title}</div>
      {children}
    </div>
  );
}

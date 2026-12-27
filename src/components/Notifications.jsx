export default function Notifications({ items, onDismiss, mobile }) {
  return (
    <div className={`fixed right-3 z-[9999] flex flex-col gap-2 w-80 max-w-[calc(100vw-1.5rem)] ${mobile ? "top-10" : "top-3"}`}>
      {items.map((n) => (
        <div
          key={n.id}
          onClick={() => {
            n.onClick?.();
            onDismiss(n.id);
          }}
          className="animate-toast-in cursor-pointer bg-surface/90 backdrop-blur-md border border-ui-800/60 shadow-[0_0_20px_rgba(0,0,0,0.5)] px-3 py-2 font-mono text-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-ui-200 font-bold truncate">{n.title}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDismiss(n.id);
              }}
              className="text-ui-600 hover:text-ui-300 text-xs"
            >
              x
            </button>
          </div>
          {n.body && <div className="text-ui-400 mt-0.5">{n.body}</div>}
        </div>
      ))}
    </div>
  );
}

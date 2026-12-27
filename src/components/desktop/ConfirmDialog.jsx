import { createPortal } from "react-dom";

export default function ConfirmDialog({ title, text, action, children, careful = false, onConfirm, onCancel }) {
  const button = "px-4 py-1 border outline-none";
  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center" onKeyDown={(e) => e.key === "Escape" && onCancel()}>
      <div className="w-96 max-w-[90vw] bg-black/90 border border-ui-800/60 font-mono text-sm text-ui-300">
        <div className="bg-ui-950/70 border-b border-ui-900/30 px-3 py-2 text-base text-ui-400">{title}</div>
        <div className="p-4 space-y-3 break-words">
          <div>{text}</div>
          {children}
        </div>
        <div className="flex justify-end gap-2 px-4 pb-4">
          <button autoFocus={careful} onClick={onCancel} className={`${button} border-ui-800/60 text-ui-400 hover:bg-accent-900/40 focus:border-accent-500`}>Cancel</button>
          <button autoFocus={!careful} onClick={onConfirm} className={`${button} border-red-500/60 text-red-400 hover:bg-red-900/40 focus:bg-red-900/40`}>{action}</button>
        </div>
      </div>
    </div>,
    document.body
  );
}

import { useEffect, useId, useRef } from "react";
import Icon from "./Icon";
import { Button } from "./ui";

// Both dialogs use the native <dialog> element: the browser traps Tab inside,
// closes on Escape and returns focus to the control that opened it.
function useModalDialog(open) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Land on the control marked data-autofocus (the safe choice or first field)
      dialog.querySelector("[data-autofocus]")?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return ref;
}

// Replaces window.confirm. Cancel gets focus first so Enter is never destructive.
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = "Confirm",
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel
}) {
  const ref = useModalDialog(open);
  const titleId = useId();

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      onClose={onCancel}
      onClick={(event) => {
        if (event.target === ref.current) onCancel();
      }}
    >
      {open && (
        <div className="p-6">
          <h2 id={titleId} className="mb-2 text-xl font-semibold">
            {title}
          </h2>
          <div className="text-fg-soft">{children}</div>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={onCancel} disabled={busy} data-autofocus>
              Cancel
            </Button>
            <Button
              variant={tone === "danger" ? "danger-solid" : "primary"}
              loading={busy}
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}

// Right-hand window for adding or editing a record. Same slide-in behaviour
// as the unit panel on the dashboard.
export function Drawer({ open, title, description, onClose, children }) {
  const ref = useModalDialog(open);
  const titleId = useId();

  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
            <div className="min-w-0">
              <h2 id={titleId} className="text-xl font-semibold">
                {title}
              </h2>
              {description && (
                <p className="mt-1 text-sm text-fg-muted">{description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="icon-btn -mr-2 -mt-1"
            >
              <Icon name="close" />
            </button>
          </header>
          <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

import { cloneElement, useEffect, useId, useRef, useState } from "react";
import Icon from "./Icon";

// Button with the app's variants. Defaults to type="button" so a button can
// never submit a form by accident, and shows a spinner while `loading`.
export function Button({
  variant = "ghost",
  size,
  block = false,
  loading = false,
  icon,
  type = "button",
  disabled,
  className = "",
  children,
  ...props
}) {
  const classes = [
    "btn",
    `btn-${variant}`,
    size ? `btn-${size}` : "",
    block ? "btn-block" : "",
    className
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <Icon name="loader" className="h-4 w-4 animate-spin" />
      ) : icon ? (
        <Icon name={icon} className="h-4 w-4" />
      ) : null}
      {children}
    </button>
  );
}

// A visible label, optional helper text and an inline error wired to the
// control with htmlFor / aria-describedby / aria-invalid. The single child
// must be the control (input, select, PasswordInput...).
export function Field({ label, hint, error, required = false, className = "", children }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {label}
        {required && (
          <span className="ml-0.5 text-brand-soft" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {cloneElement(children, {
        id,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined
      })}
      {hint && (
        <p id={hintId} className="hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="field-error">
          <Icon name="warning" className="mt-px h-4 w-4" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

// Password input with a show/hide toggle. Pasting and password managers work.
export function PasswordInput({ className = "", ...props }) {
  const [shown, setShown] = useState(false);

  return (
    <div className="relative">
      <input
        {...props}
        type={shown ? "text" : "password"}
        className={`input pr-12 ${className}`}
      />
      <button
        type="button"
        onClick={() => setShown((value) => !value)}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-[0.625rem] text-fg-muted transition-colors hover:text-fg"
      >
        <Icon name={shown ? "eye-off" : "eye"} className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}

export function SearchInput({ label, className = "", ...props }) {
  return (
    <div className={`relative ${className}`}>
      <Icon
        name="search"
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
      />
      <input type="search" aria-label={label} className="input pl-10" {...props} />
    </div>
  );
}

// Type-to-search customer picker that still works like a dropdown.
// Type a name or account number to filter, or open the full list with the
// arrow button. `value` is the selected customer id ("" when none).
// Field passes `id` and the aria props to this component, so it can be
// the single child of a Field.
export function CustomerPicker({
  customers,
  value,
  onChange,
  required = false,
  id,
  ...aria
}) {
  const listId = useId();
  const inputRef = useRef(null);
  const wrapRef = useRef(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const skipFocusOpen = useRef(false);

  const label = (c) => `${c.account_number} - ${c.full_name}`;
  const selected = customers.find((c) => String(c.id) === String(value));

  // Keep the text in step when the parent sets or clears the value
  useEffect(() => {
    setText(selected ? label(selected) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Filter by name, account number or id. Show everything when the text is
  // empty or is exactly the selected customer.
  const query = text.trim().toLowerCase();
  const showAll = query === "" || (selected && text === label(selected));
  const matches = showAll
    ? customers
    : customers.filter((c) =>
        [c.full_name, c.account_number, String(c.id)]
          .join(" ")
          .toLowerCase()
          .includes(query)
      );

  // Native required message when nothing valid is picked
  useEffect(() => {
    inputRef.current?.setCustomValidity(
      required && !selected ? "Pick a customer from the list." : ""
    );
  }, [required, selected]);

  // Close when clicking elsewhere
  useEffect(() => {
    function onDown(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  // Keep the highlighted option visible
  useEffect(() => {
    if (open && active >= 0) {
      document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [active, open, listId]);

  function choose(customer) {
    onChange(String(customer.id));
    setText(label(customer));
    setOpen(false);
    setActive(-1);
  }

  function handleInput(event) {
    setText(event.target.value);
    if (selected) onChange("");
    setOpen(true);
    setActive(0);
  }

  function handleKeyDown(event) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(0);
      } else {
        setActive((i) => Math.min(i + 1, matches.length - 1));
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === "Home" && open) {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End" && open) {
      event.preventDefault();
      setActive(matches.length - 1);
    } else if (event.key === "Enter" && open) {
      // Pick the highlighted option; never submit the form from the list
      const pick = matches[active] || (matches.length === 1 ? matches[0] : null);
      event.preventDefault();
      if (pick) choose(pick);
    } else if (event.key === "Escape" && open) {
      // Close the list only, not the surrounding panel
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <input
        {...aria}
        id={id}
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        value={text}
        onChange={handleInput}
        onFocus={(e) => {
          e.target.select();
          // The arrow button handles its own open/close, so skip it here
          if (!skipFocusOpen.current) setOpen(true);
          skipFocusOpen.current = false;
        }}
        onKeyDown={handleKeyDown}
        placeholder="Type a name or account number"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        required={required}
        className="input pr-11"
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={open ? "Hide customer list" : "Show all customers"}
        // Keep focus where it is so the click only toggles the list
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => {
          if (document.activeElement !== inputRef.current) {
            skipFocusOpen.current = true;
            inputRef.current?.focus();
          }
          setOpen((o) => !o);
        }}
        className="icon-btn absolute right-1.5 top-1/2 h-8 w-8 -translate-y-1/2"
      >
        <Icon
          name="chevron"
          className={`h-4 w-4 transition-transform ${open ? "-rotate-90" : "rotate-90"}`}
        />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Customers"
          className="absolute inset-x-0 top-full z-50 mt-1 max-h-60 overflow-auto rounded-xl border border-line-strong bg-raised p-1 shadow-xl shadow-black/50"
        >
          {matches.length === 0 ? (
            <li role="presentation" className="px-3 py-2 text-sm text-fg-muted">
              No customer matches "{text.trim()}".
            </li>
          ) : (
            matches.map((customer, index) => (
              <li
                key={customer.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={String(customer.id) === String(value)}
                // pointerdown keeps focus in the input
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(customer)}
                onPointerMove={() => setActive(index)}
                className={`flex cursor-pointer items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-[0.9375rem] ${
                  index === active ? "bg-brand/25" : ""
                }`}
              >
                <span className="truncate font-medium">{customer.full_name}</span>
                <span className="tnum shrink-0 font-mono text-sm text-brand-soft">
                  {customer.account_number}
                </span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

const noticeTones = {
  success: { box: "border-ok/35 bg-ok/10", icon: "check", color: "text-ok" },
  error: { box: "border-bad/40 bg-bad/10", icon: "warning", color: "text-bad" },
  info: { box: "border-brand-soft/35 bg-brand/10", icon: "info", color: "text-brand-soft" }
};

// Inline message. Errors use role="alert", everything else role="status".
export function Notice({ tone = "info", onDismiss, className = "", children }) {
  const style = noticeTones[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-[0.9375rem] ${style.box} ${className}`}
    >
      <Icon name={style.icon} className={`mt-0.5 h-5 w-5 ${style.color}`} />
      <div className="min-w-0 flex-1 break-words">{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="icon-btn -my-2 -mr-2 h-9 w-9"
        >
          <Icon name="close" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function Loading({ label = "Loading..." }) {
  return (
    <div
      role="status"
      className="card flex min-h-48 items-center justify-center gap-3 text-fg-muted"
    >
      <Icon name="loader" className="h-5 w-5 animate-spin" />
      <span>{label}</span>
    </div>
  );
}

// Shown when a request fails: says what happened and offers a retry
export function ErrorState({ children, onRetry }) {
  return (
    <div
      role="alert"
      className="card flex flex-col items-center gap-3 px-6 py-12 text-center"
    >
      <span className="grid h-12 w-12 place-items-center rounded-full bg-bad/15 text-bad">
        <Icon name="warning" className="h-6 w-6" />
      </span>
      <p className="max-w-md text-fg-soft">{children}</p>
      {onRetry && (
        <Button icon="refresh" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ icon = "search", title, action, children }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-brand/15 text-brand-soft">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <h3 className="text-lg font-semibold">{title}</h3>
      {children && <p className="max-w-sm text-fg-muted">{children}</p>}
      {action}
    </div>
  );
}

// Card that holds a row of filters
export function FilterBar({ className = "", children }) {
  return (
    <section
      aria-label="Filters"
      className={`card mb-4 grid gap-3 p-4 ${className}`}
    >
      {children}
    </section>
  );
}

// "Showing 3 of 12 units", announced politely when filters change
export function ResultCount({ shown, total, noun }) {
  return (
    <p role="status" className="mb-3 text-sm text-fg-muted">
      Showing <span className="tnum font-medium text-fg-soft">{shown}</span> of{" "}
      <span className="tnum font-medium text-fg-soft">{total}</span> {noun}
    </p>
  );
}

// Scrollable wrapper so wide tables never make the whole page scroll sideways
export function TableWrap({ label, children }) {
  return (
    <div className="table-wrap" role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  );
}
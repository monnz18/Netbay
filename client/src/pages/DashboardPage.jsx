import { useEffect, useMemo, useRef, useState } from "react";
import api from "../services/api";
import Icon from "../components/Icon";
import StatusBadge from "../components/StatusBadge";
import { ConfirmDialog } from "../components/Dialogs";
import {
  Button,
  EmptyState,
  CustomerPicker,
  ErrorState,
  Field,
  Loading,
  Notice,
  SearchInput
} from "../components/ui";
import useNow from "../hooks/useNow";
import {
  formatDateTime,
  formatElapsed,
  formatMinutes,
  LOW_MINUTES,
  minutesLeft,
  unitType,
  isSameDay,
  peso,
  sessionStats
} from "../lib/format";

const STATUS_ORDER = { Available: 0, "In Use": 1, Maintenance: 2 };
const STATUS_FILTERS = ["All", "Available", "In Use", "Maintenance"];
const TYPE_ICON = { PC: "units", Console: "gamepad", Arcade: "bolt" };

// The floor is shown in two segments: PCs first, then consoles and arcade
// machines together. Anything that is not a console or arcade goes with the PCs.
const SEGMENTS = [
  { key: "pc", title: "PCs", match: (type) => type !== "Console" && type !== "Arcade" },
  { key: "play", title: "Consoles & Arcade", match: (type) => type === "Console" || type === "Arcade" }
];

// Prepaid balance of the customer on a running session, with time left.
// Turns amber when it is nearly used up.
function PrepaidStatus({ session, customer }) {
  const now = useNow();
  const balance = Number(customer?.balance ?? 0);
  if (!customer || balance <= 0) {
    return (
      <p className="mt-4 border-t border-line pt-3 text-sm text-fg-muted">
        No prepaid balance. Billed at the counter.
      </p>
    );
  }
  const { cost } = sessionStats(session, now);
  const left = minutesLeft(balance, cost, session.hourly_rate);
  const low = left !== null && left <= LOW_MINUTES;
  return (
    <div className="mt-4 border-t border-line pt-3 text-sm">
      <p className="text-fg-muted">Prepaid balance</p>
      <p className="tnum font-mono text-lg font-semibold">{peso(balance)}</p>
      {left !== null && (
        <p className={`mt-1 flex items-center gap-1.5 ${low ? "font-medium text-warn" : "text-fg-soft"}`}>
          {low && <Icon name="warning" className="h-4 w-4" />}
          {left === 0 ? "Balance used up. Rest is billed at the counter." : `About ${formatMinutes(left)} left${low ? ". Running low" : ""}`}
        </p>
      )}
    </div>
  );
}

// Live time and cost of a running session. These small components are the
// only things that re-render every second.
function LiveStats({ session, variant }) {
  const now = useNow();
  const { seconds, cost } = sessionStats(session, now);

  if (variant === "tile") {
    return (
      <>
        <span className="tnum block font-mono text-2xl font-semibold leading-tight">
          {formatElapsed(seconds)}
        </span>
        <span className="tnum block text-sm text-fg-muted">
          {peso(cost)} so far
        </span>
      </>
    );
  }

  return (
    <div className="grid gap-4">
      <div>
        <p className="text-sm text-fg-muted">Time used</p>
        <p className="tnum font-mono text-4xl font-semibold">
          {formatElapsed(seconds)}
        </p>
      </div>
      <div>
        <p className="text-sm text-fg-muted">Cost so far</p>
        <p className="tnum font-mono text-3xl font-semibold text-ok">
          {peso(cost)}
        </p>
      </div>
    </div>
  );
}

function UnitTile({ unit, session, selected, onClick }) {
  const tone =
    unit.status === "Maintenance" ? "warn" : unit.status === "In Use" ? "use" : "ok";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`tile tile-${tone}`}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="tile-icon">
          <Icon name={TYPE_ICON[unitType(unit)] || "units"} className="h-[18px] w-[18px]" />
        </span>
        <StatusBadge status={unit.status} />
      </span>

      <span className="block min-w-0">
        <span className="block truncate font-display text-xl font-semibold leading-tight">
          {unit.unit_number}
        </span>

        {unit.status === "In Use" && session ? (
          <>
            <span className="mb-1.5 block truncate text-sm font-medium text-fg-soft">
              {session.customer_name}
            </span>
            <LiveStats session={session} variant="tile" />
          </>
        ) : unit.status === "In Use" ? (
          <span className="block text-sm text-fg-muted">No active session found</span>
        ) : unit.status === "Maintenance" ? (
          <span className="block text-sm text-fg-muted">Out of service</span>
        ) : (
          <>
            <span className="block truncate text-sm text-fg-muted">{unit.rate_name}</span>
            <span className="tnum block font-mono text-sm text-fg-soft">
              {peso(unit.hourly_rate)}/hr
            </span>
          </>
        )}
      </span>
    </button>
  );
}

function StatCard({ icon, label, children }) {
  return (
    <div className="card p-4">
      <p className="mb-2 flex items-center gap-2 text-sm font-medium text-fg-muted">
        <Icon name={icon} className="h-4 w-4" />
        {label}
      </p>
      {children}
    </div>
  );
}

export default function DashboardPage() {
  const [units, setUnits] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);

  // Side panel
  const [panelOpen, setPanelOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [customerId, setCustomerId] = useState("");
  const [starting, setStarting] = useState(false);
  const [endTarget, setEndTarget] = useState(null);
  const [collecting, setCollecting] = useState(false);
  const [ending, setEnding] = useState(false);
  const panelRef = useRef(null);
  const lastTileRef = useRef(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState("unit");

  async function loadAll(silent = false) {
    try {
      if (!silent) setLoading(true);
      setError("");
      const [u, c, s] = await Promise.all([
        api.get("/units"),
        api.get("/customers"),
        api.get("/sessions")
      ]);
      setUnits(u.data);
      setCustomers(c.data);
      setSessions(s.data);
    } catch (err) {
      console.error("Failed to load dashboard:", err);
      if (!silent) setError("Unable to load the dashboard. Please check the server.");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  // Load on open, then refresh quietly every 10 seconds
  useEffect(() => {
    loadAll();
    const refresh = setInterval(() => loadAll(true), 10000);
    return () => clearInterval(refresh);
  }, []);

  function closePanel() {
    setPanelOpen(false);
    lastTileRef.current?.focus();
  }

  // Esc closes the side panel (unless a dialog is open: it handles Esc itself)
  useEffect(() => {
    if (!panelOpen) return undefined;
    function handleKey(event) {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      setPanelOpen(false);
      lastTileRef.current?.focus();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [panelOpen]);

  // Move focus into the panel when it opens or switches unit
  useEffect(() => {
    if (panelOpen) panelRef.current?.focus();
  }, [panelOpen, selectedId]);

  function handleTileClick(unit, event) {
    if (panelOpen && selectedId === unit.id) {
      closePanel();
      return;
    }
    lastTileRef.current = event.currentTarget;
    setSelectedId(unit.id);
    setCustomerId("");
    setFeedback(null);
    setPanelOpen(true);
  }

  async function handleStart(event) {
    event.preventDefault();
    try {
      setStarting(true);
      setFeedback(null);
      await api.post("/sessions/start", {
        unit_id: selectedId,
        customer_id: Number(customerId)
      });
      setCustomerId("");
      setFeedback({ tone: "success", text: "Session started." });
      await loadAll(true);
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err.response?.data?.message || "Failed to start session."
      });
    } finally {
      setStarting(false);
    }
  }

  async function handleEnd() {
    if (!endTarget) return;
    try {
      setEnding(true);
      setFeedback(null);
      const response = await api.post(`/sessions/${endTarget.id}/end`);
      const { duration_minutes, amount, paid_from_balance, cash_due, payment_id } = response.data;
      const split =
        Number(paid_from_balance) > 0
          ? Number(cash_due) > 0
            ? ` ${peso(paid_from_balance)} came from the prepaid balance. Collect ${peso(cash_due)} in cash.`
            : ` Fully paid from the prepaid balance.`
          : ` Collect ${peso(cash_due)} at the counter.`;
      setFeedback({
        tone: "success",
        text: `Session ended. ${duration_minutes} min, total ${peso(amount)}.${split}`,
        // One-click shortcut for a customer who pays right away
        collect: Number(cash_due) > 0 ? { paymentId: payment_id, amount: Number(cash_due) } : null
      });
      await loadAll(true);
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err.response?.data?.message || "Failed to end session."
      });
    } finally {
      setEnding(false);
      setEndTarget(null);
    }
  }

  // The customer paid right now: record the full amount owed
  async function handleCollectNow() {
    if (!feedback?.collect) return;
    try {
      setCollecting(true);
      await api.post(`/payments/${feedback.collect.paymentId}/collect`, {
        amount: feedback.collect.amount
      });
      setFeedback({
        tone: "success",
        text: `Payment of ${peso(feedback.collect.amount)} recorded. Nothing more is owed.`
      });
      await loadAll(true);
    } catch (err) {
      setFeedback({
        tone: "error",
        text: err.response?.data?.message || "Could not record the payment. Use the Unpaid tab."
      });
    } finally {
      setCollecting(false);
    }
  }

  // Active session per unit
  const activeByUnit = useMemo(() => {
    const map = {};
    sessions
      .filter((s) => s.status === "Active")
      .forEach((s) => {
        map[s.unit_id] = s;
      });
    return map;
  }, [sessions]);

  const selectedUnit = units.find((u) => u.id === selectedId) || null;
  const selectedSession = selectedUnit ? activeByUnit[selectedUnit.id] : null;
  // A customer can only use one unit at a time, so anyone with a running
  // session is left out of the picker.
  const busyCustomerIds = new Set(
    sessions.filter((s) => s.status === "Active").map((s) => s.customer_id)
  );
  const freeCustomers = customers.filter((c) => !busyCustomerIds.has(c.id));
  const pickedCustomer = customers.find((c) => String(c.id) === String(customerId));

  // Stats
  const counts = {
    All: units.length,
    Available: units.filter((u) => u.status === "Available").length,
    "In Use": units.filter((u) => u.status === "In Use").length,
    Maintenance: units.filter((u) => u.status === "Maintenance").length
  };
  const today = new Date();
  const incomeToday = sessions
    .filter(
      (s) =>
        s.status === "Completed" &&
        s.end_time &&
        isSameDay(new Date(s.end_time), today)
    )
    .reduce((sum, s) => sum + Number(s.amount_due || 0), 0);
  const percent = (n) => (counts.All ? (n / counts.All) * 100 : 0);

  // Search, filter, sort
  const visibleUnits = units
    .filter((unit) => {
      const session = activeByUnit[unit.id];
      const text = `${unit.unit_number} ${unit.rate_name} ${
        session?.customer_name || ""
      }`.toLowerCase();
      const matchesSearch = text.includes(search.trim().toLowerCase());
      const matchesStatus =
        statusFilter === "All" || unit.status === statusFilter;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      const byNumber = a.unit_number.localeCompare(b.unit_number, undefined, {
        numeric: true
      });
      if (sortBy === "status") {
        return STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || byNumber;
      }
      if (sortBy === "rate") {
        return Number(a.hourly_rate) - Number(b.hourly_rate) || byNumber;
      }
      return byNumber;
    });

  function clearFilters() {
    setSearch("");
    setStatusFilter("All");
  }

  return (
    <>
      {/* Main area (makes room for the panel on wide screens) */}
      <div
        className={`transition-[padding] duration-300 ${
          panelOpen ? "xl:pr-[23.5rem]" : ""
        }`}
      >
        {loading ? (
          <Loading label="Loading dashboard..." />
        ) : error ? (
          <ErrorState onRetry={() => loadAll()}>{error}</ErrorState>
        ) : (
          <>
            {/* Stats */}
            <section aria-label="Summary" className="mb-6 grid gap-4 sm:grid-cols-3">
              <StatCard icon="wallet" label="Income today">
                <p className="tnum font-mono text-3xl font-semibold text-ok">
                  {peso(incomeToday)}
                </p>
              </StatCard>

              <StatCard icon="units" label="Occupancy">
                <p className="tnum text-3xl font-semibold">
                  <span className="font-mono">{counts["In Use"]}</span>
                  <span className="text-lg font-normal text-fg-muted">
                    {" "}
                    of {counts.All} in use
                  </span>
                </p>
                <div
                  role="img"
                  aria-label={`${counts["In Use"]} in use, ${counts.Available} available, ${counts.Maintenance} in maintenance`}
                  className="mt-3 flex h-2 overflow-hidden rounded-full bg-raised"
                >
                  <span className="bg-use" style={{ width: `${percent(counts["In Use"])}%` }} />
                  <span className="bg-ok" style={{ width: `${percent(counts.Available)}%` }} />
                  <span className="bg-warn" style={{ width: `${percent(counts.Maintenance)}%` }} />
                </div>
              </StatCard>

              <StatCard icon="customers" label="Customers">
                <p className="tnum font-mono text-3xl font-semibold">
                  {customers.length}
                </p>
              </StatCard>
            </section>

            {/* Toolbar */}
            <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_13rem]">
              <SearchInput
                label="Search units"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search unit, rate or customer"
              />

              <div role="group" aria-label="Filter by status" className="order-last flex flex-wrap gap-2 sm:col-span-2">
                {STATUS_FILTERS.map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    aria-pressed={statusFilter === status}
                    onClick={() => setStatusFilter(status)}
                  >
                    {status}
                    <span className="tnum font-mono text-xs opacity-80">
                      {counts[status]}
                    </span>
                  </Button>
                ))}
              </div>

              <div>
                <label htmlFor="unit-sort" className="sr-only">
                  Sort units by
                </label>
                <select
                  id="unit-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="input"
                >
                  <option value="unit">Sort: Unit number</option>
                  <option value="status">Sort: Status</option>
                  <option value="rate">Sort: Rate</option>
                </select>
              </div>
            </div>

            {/* Unit tiles */}
            {units.length === 0 ? (
              <EmptyState icon="units" title="No units yet">
                Add your first PC, console or arcade machine in the Units tab.
              </EmptyState>
            ) : visibleUnits.length === 0 ? (
              <EmptyState
                title="No units match"
                action={
                  <Button onClick={clearFilters} icon="close">
                    Clear filters
                  </Button>
                }
              >
                Try a different search or status.
              </EmptyState>
            ) : (
              <div className="grid gap-8">
                {SEGMENTS.map((segment) => {
                  const inSegment = visibleUnits.filter(
                    (unit) => segment.match(unitType(unit))
                  );
                  if (inSegment.length === 0) return null;
                  const busy = inSegment.filter((unit) => unit.status === "In Use").length;
                  return (
                    <section key={segment.key} aria-labelledby={`seg-${segment.key}`}>
                      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-2">
                        <h2 id={`seg-${segment.key}`} className="text-xl font-semibold">
                          {segment.title}
                        </h2>
                        <p className="tnum text-sm text-fg-muted">
                          {inSegment.length} unit{inSegment.length === 1 ? "" : "s"}
                          {" · "}
                          {busy} in use
                        </p>
                      </div>
                      <ul className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-4">
                        {inSegment.map((unit) => (
                          <li key={unit.id}>
                            <UnitTile
                              unit={unit}
                              session={activeByUnit[unit.id]}
                              selected={panelOpen && selectedId === unit.id}
                              onClick={(event) => handleTileClick(unit, event)}
                            />
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Side panel (hidden until a tile is clicked) */}
      <aside
        ref={panelRef}
        tabIndex={-1}
        inert={!panelOpen}
        aria-labelledby="unit-panel-title"
        className={`fixed inset-y-0 right-0 z-30 flex w-full flex-col border-l border-line-strong bg-panel shadow-[-24px_0_60px_rgba(0,0,0,0.45)] outline-none transition-[transform,visibility] duration-300 ease-soft sm:w-[22rem] ${
          panelOpen ? "visible translate-x-0" : "invisible translate-x-full"
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-fg-muted">
              Unit
            </p>
            <h2 id="unit-panel-title" className="truncate text-2xl font-bold">
              {selectedUnit?.unit_number || "Unit"}
            </h2>
            {selectedUnit && (
              <div className="mt-1.5">
                <StatusBadge status={selectedUnit.status} />
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={closePanel}
            aria-label="Close panel"
            className="icon-btn -mr-2 -mt-1"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {selectedUnit && (
            <>
              <dl className="mb-6 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div>
                  <dt className="text-fg-muted">Type</dt>
                  <dd className="font-medium">{unitType(selectedUnit) || "-"}</dd>
                </div>
                <div>
                  <dt className="text-fg-muted">Rate</dt>
                  <dd className="font-medium">
                    {selectedUnit.rate_name}{" "}
                    <span className="tnum font-mono text-fg-soft">
                      {peso(selectedUnit.hourly_rate)}/hr
                    </span>
                  </dd>
                </div>
                {selectedUnit.specifications && (
                  <div className="col-span-2">
                    <dt className="text-fg-muted">Specifications</dt>
                    <dd className="text-fg-soft">{selectedUnit.specifications}</dd>
                  </div>
                )}
              </dl>

              {/* Available: start a session */}
              {selectedUnit.status === "Available" && (
                <form onSubmit={handleStart} className="grid gap-4">
                  <h3 className="text-lg font-semibold">Start session</h3>
                  <Field
                    label="Customer"
                    required
                    hint={
                      customers.length === 0
                        ? "No customers yet. Add one in the Customers tab."
                        : freeCustomers.length === 0
                        ? "Every customer is in a session right now."
                        : "Customers already using a unit are not listed."
                    }
                  >
                    <CustomerPicker
                      customers={freeCustomers}
                      value={customerId}
                      onChange={setCustomerId}
                      required
                    />
                  </Field>
                  {pickedCustomer && Number(pickedCustomer.unpaid) > 0 && (
                    <Notice tone="error">
                      {pickedCustomer.full_name} still owes{" "}
                      <strong className="tnum font-mono">{peso(pickedCustomer.unpaid)}</strong>{" "}
                      from earlier sessions. See the Unpaid tab.
                    </Notice>
                  )}
                  {pickedCustomer && (
                    <p className="-mt-1 text-sm text-fg-soft">
                      {Number(pickedCustomer.balance) > 0 ? (
                        <>
                          Prepaid balance{" "}
                          <span className="tnum font-mono font-semibold text-ok">
                            {peso(pickedCustomer.balance)}
                          </span>
                          {Number(selectedUnit.hourly_rate) > 0 && (
                            <>
                              , about{" "}
                              {formatMinutes(
                                minutesLeft(pickedCustomer.balance, 0, selectedUnit.hourly_rate)
                              )}{" "}
                              at this unit
                            </>
                          )}
                        </>
                      ) : (
                        "No prepaid balance. Billed at the counter."
                      )}
                    </p>
                  )}
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    block
                    icon="play"
                    loading={starting}
                  >
                    {starting ? "Starting..." : "Start session"}
                  </Button>
                </form>
              )}

              {/* In use: session details */}
              {selectedUnit.status === "In Use" && (
                <div className="grid gap-4">
                  <h3 className="text-lg font-semibold">Session in progress</h3>
                  {selectedSession ? (
                    <>
                      <div className="rounded-xl border border-use/30 bg-use/5 p-4">
                        <dl className="mb-4 grid gap-3 text-sm">
                          <div>
                            <dt className="text-fg-muted">Customer</dt>
                            <dd className="text-base font-medium">
                              {selectedSession.customer_name}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-fg-muted">Started</dt>
                            <dd>{formatDateTime(selectedSession.start_time)}</dd>
                          </div>
                        </dl>
                        <LiveStats session={selectedSession} variant="panel" />
                        <PrepaidStatus
                          session={selectedSession}
                          customer={customers.find((c) => c.id === selectedSession.customer_id)}
                        />
                      </div>
                      <Button
                        variant="danger"
                        size="lg"
                        block
                        icon="stop"
                        onClick={() => setEndTarget(selectedSession)}
                      >
                        End session
                      </Button>
                    </>
                  ) : (
                    <Notice tone="info">
                      No active session was found for this unit. Check its status
                      in the Units tab.
                    </Notice>
                  )}
                </div>
              )}

              {/* Maintenance */}
              {selectedUnit.status === "Maintenance" && (
                <div className="rounded-xl border border-warn/30 bg-warn/5 p-4">
                  <h3 className="mb-1 flex items-center gap-2 text-lg font-semibold text-warn">
                    <Icon name="wrench" className="h-5 w-5" />
                    Under maintenance
                  </h3>
                  <p className="text-sm text-fg-soft">
                    This unit cannot be used right now. Change its status to
                    Available in the Units tab when it is ready.
                  </p>
                </div>
              )}

              {feedback && (
                <Notice tone={feedback.tone} className="mt-5" onDismiss={() => setFeedback(null)}>
                  {feedback.text}
                  {feedback.collect && (
                    <div className="mt-3">
                      <Button
                        size="sm"
                        variant="primary"
                        icon="wallet"
                        loading={collecting}
                        onClick={handleCollectNow}
                      >
                        Customer paid {peso(feedback.collect.amount)}
                      </Button>
                      <p className="mt-2 text-sm text-fg-muted">
                        Not paid yet? Leave it. It stays in the Unpaid tab.
                      </p>
                    </div>
                  )}
                </Notice>
              )}
            </>
          )}
        </div>
      </aside>

      <ConfirmDialog
        open={endTarget !== null}
        title="End this session?"
        confirmLabel="End session"
        busy={ending}
        onConfirm={handleEnd}
        onCancel={() => setEndTarget(null)}
      >
        {endTarget && (
          <p>
            The customer is billed for the time used. Any prepaid balance is used
            first, and the rest is paid at the counter.{" "}
            <span className="font-medium text-fg">
              {endTarget.customer_name}, {endTarget.unit_number}.
            </span>
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}

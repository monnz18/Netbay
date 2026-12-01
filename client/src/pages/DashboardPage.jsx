import { useEffect, useMemo, useState } from "react";
import api from "../services/api";

const t = {
  page: "bg-zinc-950 text-zinc-100",
  side: "border-zinc-800 bg-zinc-900",
  bar: "border-zinc-800",
  card: "border-blue-500/60 bg-zinc-900",
  dashed: "border-zinc-700 text-zinc-300 hover:border-zinc-500",
  muted: "text-zinc-400",
  input: "border-zinc-700 bg-zinc-900 text-zinc-100 placeholder-zinc-500",
  chip: "bg-zinc-800 text-zinc-200",
  stat: "border-zinc-800 bg-zinc-900",
  box: "border-zinc-800 bg-zinc-950"
};

const STATUS_ORDER = { Available: 0, "In Use": 1, Maintenance: 2 };

const peso = (value) => `₱${Number(value).toFixed(2)}`;

function formatElapsed(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// Live numbers for an active session (same rounding as the server)
function sessionStats(session, now) {
  const seconds = Math.max(
    0,
    Math.floor((now - new Date(session.start_time).getTime()) / 1000)
  );
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  const cost =
    Math.round((minutes / 60) * Number(session.hourly_rate) * 100) / 100;
  return { seconds, minutes, cost };
}

function UnitCard({ unit, session, selected, now, onClick }) {
  const base = "block min-h-[11rem] w-full rounded-xl p-4 text-left transition";
  const ring = selected ? " ring-2 ring-blue-500" : "";

  // In use: customer, live timer, and running cost
  if (unit.status === "In Use" && session) {
    const { seconds, cost } = sessionStats(session, now);
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${base} border ${t.card}${ring}`}
      >
        <span className="flex items-center justify-between">
          <span className={`rounded px-2 py-1 text-xs font-semibold ${t.chip}`}>
            {unit.unit_number}
          </span>
          <span className="h-2 w-2 rounded-full bg-green-500" />
        </span>
        <span className="mt-3 block font-semibold">{unit.rate_name}</span>
        <span className={`block text-xs ${t.muted}`}>
          {peso(session.hourly_rate)}/hr
        </span>
        <span className="mt-3 block truncate text-sm font-medium">
          {session.customer_name}
        </span>
        <span className={`block text-xs ${t.muted}`}>
          {formatElapsed(seconds)} | {peso(cost)} so far
        </span>
      </button>
    );
  }

  // Maintenance
  if (unit.status === "Maintenance") {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${base} flex flex-col items-center justify-center border-2 border-dashed text-center ${t.dashed}${ring}`}
      >
        <span className="text-lg font-semibold">{unit.unit_number}</span>
        <span className="text-sm text-amber-500">Maintenance</span>
      </button>
    );
  }

  // Available
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${base} flex flex-col items-center justify-center border-2 border-dashed text-center ${t.dashed}${ring}`}
    >
      <span className="text-lg font-semibold">{unit.unit_number}</span>
      <span className="text-sm text-green-500">Available</span>
      <span className={`mt-1 text-xs ${t.muted}`}>
        {unit.rate_name} ({peso(unit.hourly_rate)}/hr)
      </span>
    </button>
  );
}

export default function DashboardPage() {
  const [units, setUnits] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Side panel
  const [panelOpen, setPanelOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [customerId, setCustomerId] = useState("");
  const [starting, setStarting] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState("unit");

  const [now, setNow] = useState(Date.now());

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

  // Load on open, then refresh quietly every 30 seconds
  useEffect(() => {
    loadAll();
    const refresh = setInterval(() => loadAll(true), 10000);
    return () => clearInterval(refresh);
  }, []);

  // Tick every second for the live timers
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  // Esc closes the side panel
  useEffect(() => {
    function handleKey(event) {
      if (event.key === "Escape") setPanelOpen(false);
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  function handleTileClick(unit) {
    if (panelOpen && selectedId === unit.id) {
      setPanelOpen(false);
      return;
    }
    setSelectedId(unit.id);
    setCustomerId("");
    setMessage("");
    setPanelOpen(true);
  }

  async function handleStart(event) {
    event.preventDefault();
    try {
      setStarting(true);
      setMessage("");
      await api.post("/sessions/start", {
        unit_id: selectedId,
        customer_id: Number(customerId)
      });
      setCustomerId("");
      setMessage("Session started.");
      await loadAll(true);
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to start session.");
    } finally {
      setStarting(false);
    }
  }

  async function handleEnd(sessionId) {
    if (!window.confirm("End this session and compute the payment?")) return;
    try {
      setMessage("");
      const response = await api.post(`/sessions/${sessionId}/end`);
      const { duration_minutes, amount } = response.data;
      setMessage(
        `Session ended. ${duration_minutes} min, total ${peso(amount)}.`
      );
      await loadAll(true);
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to end session.");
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

  // Stats
  const counts = {
    total: units.length,
    available: units.filter((u) => u.status === "Available").length,
    inUse: units.filter((u) => u.status === "In Use").length,
    maintenance: units.filter((u) => u.status === "Maintenance").length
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

  const stats = [
    { label: "Total Units", value: counts.total, color: "" },
    { label: "Available", value: counts.available, color: "text-green-500" },
    { label: "In Use", value: counts.inUse, color: "text-blue-500" },
    { label: "Maintenance", value: counts.maintenance, color: "text-amber-500" },
    { label: "Customers", value: customers.length, color: "" },
    { label: "Income Today", value: peso(incomeToday), color: "text-green-500" }
  ];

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

  // Numbers for the in-use view in the side panel
  const liveStats = selectedSession ? sessionStats(selectedSession, now) : null;

  return (
    <div
      className={`relative min-h-[34rem] overflow-hidden rounded-xl border ${t.bar} ${t.page}`}
    >
      {/* Main area (makes room for the panel on wide screens) */}
      <div
        className={`p-4 transition-[padding] duration-300 md:p-6 ${
          panelOpen ? "lg:pr-[21.5rem]" : ""
        }`}
      >
        {/* Top bar */}
        <div className="mb-6 grid gap-3 md:grid-cols-[1fr_auto_auto]">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search unit, rate, or customer"
            className={`rounded-lg border p-2 ${t.input}`}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`rounded-lg border p-2 ${t.input}`}
          >
            <option value="All">All statuses</option>
            <option>Available</option>
            <option>In Use</option>
            <option>Maintenance</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className={`rounded-lg border p-2 ${t.input}`}
          >
            <option value="unit">Sort: Unit number</option>
            <option value="status">Sort: Status</option>
            <option value="rate">Sort: Rate</option>
          </select>
        </div>

        {/* Stats */}
        <div className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-zinc-800 bg-zinc-800 md:grid-cols-3 xl:grid-cols-6">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-zinc-900 px-4 py-3">
              <p className={`text-xs ${t.muted}`}>{stat.label}</p>
              <p className={`text-lg font-semibold tabular-nums ${stat.color}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Unit tiles */}
        {loading ? (
          <p>Loading dashboard...</p>
        ) : error ? (
          <p className="text-red-500">{error}</p>
        ) : units.length === 0 ? (
          <p>No units yet. Add some in the Units tab.</p>
        ) : visibleUnits.length === 0 ? (
          <p>No units match the filters.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {visibleUnits.map((unit) => (
              <UnitCard
                key={unit.id}
                unit={unit}
                session={activeByUnit[unit.id]}
                selected={panelOpen && selectedId === unit.id}
                now={now}
                onClick={() => handleTileClick(unit)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Side panel (hidden until a tile is clicked) */}
      <aside
        aria-hidden={!panelOpen}
        className={`absolute inset-y-0 right-0 z-10 w-full overflow-y-auto border-l p-6 transition-[transform,visibility] duration-300 sm:w-80 ${t.side} ${
          panelOpen ? "visible translate-x-0" : "invisible translate-x-full"
        }`}
      >
        {selectedUnit && (
          <>
            <div className="mb-6 flex items-start justify-between">
              <div>
                <p className={`text-xs ${t.muted}`}>Unit</p>
                <h2 className="text-2xl font-semibold">
                  {selectedUnit.unit_number}
                </h2>
                <p className={`text-sm ${t.muted}`}>
                  {selectedUnit.rate_name} ({peso(selectedUnit.hourly_rate)}/hr)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                aria-label="Close panel"
                className={`rounded-lg border px-3 py-1 ${t.input}`}
              >
                ✕
              </button>
            </div>

            {selectedUnit.specifications && (
              <p className={`mb-6 text-sm ${t.muted}`}>
                {selectedUnit.specifications}
              </p>
            )}

            {/* Available: start a session */}
            {selectedUnit.status === "Available" && (
              <form onSubmit={handleStart} className="grid gap-4">
                <h3 className="text-lg font-semibold">Start Session</h3>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  required
                  className={`rounded-lg border p-3 ${t.input}`}
                >
                  <option value="">Select customer</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.account_number} - {customer.full_name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={starting}
                  className="rounded-lg bg-blue-600 p-3 text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {starting ? "Starting..." : "Start"}
                </button>
              </form>
            )}

            {/* In use: session details */}
            {selectedUnit.status === "In Use" && (
              <div className="grid gap-4">
                <h3 className="text-lg font-semibold">Session in Progress</h3>
                {selectedSession && liveStats ? (
                  <>
                    <div className={`rounded-lg border p-4 ${t.box}`}>
                      <p className={`text-xs ${t.muted}`}>Customer</p>
                      <p className="font-medium">
                        {selectedSession.customer_name}
                      </p>
                      <p className={`mt-3 text-xs ${t.muted}`}>Started</p>
                      <p className="text-sm">
                        {new Date(selectedSession.start_time).toLocaleString()}
                      </p>
                      <p className={`mt-3 text-xs ${t.muted}`}>Time used</p>
                      <p className="text-2xl font-semibold">
                        {formatElapsed(liveStats.seconds)}
                      </p>
                      <p className={`mt-3 text-xs ${t.muted}`}>Cost so far</p>
                      <p className="text-xl font-semibold text-green-500">
                        {peso(liveStats.cost)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleEnd(selectedSession.id)}
                      className="rounded-lg bg-red-600 p-3 text-white hover:bg-red-700"
                    >
                      End Session
                    </button>
                  </>
                ) : (
                  <p className={`text-sm ${t.muted}`}>
                    No active session was found for this unit. Check its status
                    in the Units tab.
                  </p>
                )}
              </div>
            )}

            {/* Maintenance */}
            {selectedUnit.status === "Maintenance" && (
              <div className="grid gap-2">
                <h3 className="text-lg font-semibold text-amber-500">
                  Under Maintenance
                </h3>
                <p className={`text-sm ${t.muted}`}>
                  This unit cannot be used right now. Change its status to
                  Available in the Units tab when it is ready.
                </p>
              </div>
            )}

            {message && <p className="mt-4 text-sm">{message}</p>}
          </>
        )}
      </aside>
    </div>
  );
}
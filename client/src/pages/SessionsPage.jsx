import { useEffect, useState } from "react";
import api from "../services/api";
import StatusBadge from "../components/StatusBadge";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  FilterBar,
  Loading,
  SearchInput,
  TableWrap
} from "../components/ui";
import { formatDateTime, peso, toDateString } from "../lib/format";

// Whether the money for an ended session has been collected
function PaymentBadge({ session }) {
  if (session.status !== "Completed" || session.payment_id == null) {
    return <span className="text-fg-muted">-</span>;
  }
  const owed = Number(session.cash_due) - Number(session.cash_collected);
  if (owed <= 0.004) {
    return (
      <span className="pill pill-ok">
        <span className="dot" aria-hidden="true" />
        Paid
      </span>
    );
  }
  const partial = Number(session.cash_collected) > 0;
  return (
    <span className="pill pill-warn">
      <span className="dot" aria-hidden="true" />
      {partial ? "Partly paid" : "Unpaid"} {peso(owed)}
    </span>
  );
}

export default function SessionsPage() {
  const [units, setUnits] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [unitFilter, setUnitFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  async function loadAll() {
    try {
      setLoading(true);
      setError("");
      const [u, s] = await Promise.all([
        api.get("/units"),
        api.get("/sessions")
      ]);
      setUnits(u.data);
      setSessions(s.data);
    } catch (err) {
      console.error("Failed to load data:", err);
      setError("Unable to load data. Please check the server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function setToday() {
    const today = toDateString(new Date());
    setDateFrom(today);
    setDateTo(today);
  }

  function clearFilters() {
    setSearch("");
    setStatusFilter("All");
    setUnitFilter("All");
    setDateFrom("");
    setDateTo("");
  }

  const filteredSessions = sessions.filter((s) => {
    const text = `${s.customer_name} ${s.unit_number}`.toLowerCase();
    const matchesSearch = text.includes(search.trim().toLowerCase());
    const matchesStatus = statusFilter === "All" || s.status === statusFilter;
    const matchesUnit = unitFilter === "All" || String(s.unit_id) === unitFilter;

    const startDate = toDateString(s.start_time);
    const matchesFrom = dateFrom === "" || startDate >= dateFrom;
    const matchesTo = dateTo === "" || startDate <= dateTo;

    return matchesSearch && matchesStatus && matchesUnit && matchesFrom && matchesTo;
  });

  const hasFilters =
    search !== "" ||
    statusFilter !== "All" ||
    unitFilter !== "All" ||
    dateFrom !== "" ||
    dateTo !== "";

  const billedInView = filteredSessions.reduce(
    (sum, s) => sum + Number(s.amount_due || 0),
    0
  );

  return (
    <div>
      <FilterBar className="sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]">
        <Field label="Search">
          <SearchInput
            label="Search customer or unit"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Customer or unit"
          />
        </Field>
        <Field label="Status">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input"
          >
            <option value="All">All statuses</option>
            <option>Active</option>
            <option>Completed</option>
          </select>
        </Field>
        <Field label="Unit">
          <select
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
            className="input"
          >
            <option value="All">All units</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.unit_number}
              </option>
            ))}
          </select>
        </Field>
        <Field label="From">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="input"
          />
        </Field>
        <Field label="To">
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="input"
          />
        </Field>
        <div className="flex items-end gap-2 sm:col-span-2 xl:col-span-1">
          <Button onClick={setToday} icon="calendar">
            Today
          </Button>
          <Button variant="quiet" onClick={clearFilters} disabled={!hasFilters}>
            Clear
          </Button>
        </div>
      </FilterBar>

      {loading ? (
        <Loading label="Loading sessions..." />
      ) : error ? (
        <ErrorState onRetry={loadAll}>{error}</ErrorState>
      ) : sessions.length === 0 ? (
        <EmptyState icon="sessions" title="No sessions yet">
          Sessions appear here as soon as one is started from the dashboard.
        </EmptyState>
      ) : (
        <>
          <p
            role="status"
            className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-fg-muted"
          >
            <span>
              Showing{" "}
              <span className="tnum font-medium text-fg-soft">
                {filteredSessions.length}
              </span>{" "}
              of <span className="tnum font-medium text-fg-soft">{sessions.length}</span>{" "}
              sessions
            </span>
            <span>
              Billed in view:{" "}
              <span className="tnum font-mono font-medium text-ok">
                {peso(billedInView)}
              </span>
            </span>
          </p>

          {filteredSessions.length === 0 ? (
            <EmptyState
              title="No sessions match"
              action={
                <Button onClick={clearFilters} icon="close">
                  Clear filters
                </Button>
              }
            >
              Try widening the date range or removing a filter.
            </EmptyState>
          ) : (
            <TableWrap label="Sessions">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Unit</th>
                    <th scope="col">Customer</th>
                    <th scope="col">Start</th>
                    <th scope="col">End</th>
                    <th scope="col" className="num">Minutes</th>
                    <th scope="col" className="num">Rate/hr</th>
                    <th scope="col" className="num">Amount</th>
                    <th scope="col">Payment</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSessions.map((s) => (
                    <tr key={s.id}>
                      <td className="font-display font-semibold">{s.unit_number}</td>
                      <td>{s.customer_name}</td>
                      <td className="whitespace-nowrap text-fg-soft">
                        {formatDateTime(s.start_time)}
                      </td>
                      <td className="whitespace-nowrap text-fg-soft">
                        {s.end_time ? formatDateTime(s.end_time) : "-"}
                      </td>
                      <td className="num">{s.duration_minutes ?? "-"}</td>
                      <td className="num">{peso(s.hourly_rate)}</td>
                      <td className="num">
                        {s.amount_due !== null ? peso(s.amount_due) : "-"}
                      </td>
                      <td>
                        <PaymentBadge session={s} />
                      </td>
                      <td>
                        <StatusBadge status={s.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </>
      )}
    </div>
  );
}

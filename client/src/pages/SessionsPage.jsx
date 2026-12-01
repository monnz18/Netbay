import { useEffect, useState } from "react";
import api from "../services/api";
import StatusBadge from "../components/StatusBadge";

function toDateString(value) {
  const d = new Date(value);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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

  return (
    <div>
      {/* Filters */}
      <div className="mb-4 grid gap-3 rounded-lg bg-white p-4 shadow md:grid-cols-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customer or unit"
          className="rounded border p-2"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded border p-2"
        >
          <option value="All">All statuses</option>
          <option>Active</option>
          <option>Completed</option>
        </select>
        <select
          value={unitFilter}
          onChange={(e) => setUnitFilter(e.target.value)}
          className="rounded border p-2"
        >
          <option value="All">All units</option>
          {units.map((unit) => (
            <option key={unit.id} value={unit.id}>
              {unit.unit_number}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={setToday}
          className="rounded bg-blue-600 p-2 text-white"
        >
          Today
        </button>

        <label className="flex items-center gap-2 text-sm">
          From
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full rounded border p-2"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          To
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full rounded border p-2"
          />
        </label>
        <button
          type="button"
          onClick={clearFilters}
          disabled={!hasFilters}
          className="rounded bg-gray-500 p-2 text-white disabled:opacity-50 md:col-span-2"
        >
          Clear filters
        </button>
      </div>

      {loading ? (
        <p>Loading sessions...</p>
      ) : error ? (
        <p className="text-red-600">{error}</p>
      ) : sessions.length === 0 ? (
        <p>No sessions yet.</p>
      ) : (
        <>
          <p className="mb-2 text-sm text-gray-600">
            Showing {filteredSessions.length} of {sessions.length} sessions
          </p>
          {filteredSessions.length === 0 ? (
            <p>No sessions match the filters.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg bg-white shadow">
              <table className="w-full text-left">
                <thead className="bg-gray-200">
                  <tr>
                    <th className="p-3">Unit</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Start</th>
                    <th className="p-3">End</th>
                    <th className="p-3">Minutes</th>
                    <th className="p-3">Rate/hr</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSessions.map((s) => (
                    <tr key={s.id} className="border-t">
                      <td className="p-3">{s.unit_number}</td>
                      <td className="p-3">{s.customer_name}</td>
                      <td className="p-3">
                        {new Date(s.start_time).toLocaleString()}
                      </td>
                      <td className="p-3">
                        {s.end_time ? new Date(s.end_time).toLocaleString() : "-"}
                      </td>
                      <td className="p-3">{s.duration_minutes ?? "-"}</td>
                      <td className="p-3">
                        ₱{Number(s.hourly_rate).toFixed(2)}
                      </td>
                      <td className="p-3">
                        {s.amount_due !== null
                          ? `₱${Number(s.amount_due).toFixed(2)}`
                          : "-"}
                      </td>
                      <td className="p-3">
                        <StatusBadge status={s.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
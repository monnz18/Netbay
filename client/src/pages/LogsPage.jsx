import { useEffect, useState } from "react";
import api from "../services/api";

const MODULES = ["Auth", "Units", "Customers", "Rates", "Sessions"];
const ACTIONS = [
  "Login",
  "Failed Login",
  "Created",
  "Updated",
  "Deleted",
  "Password Reset",
  "Session Started",
  "Session Ended"
];

const badgeColors = {
  Created: "bg-green-100 text-green-800",
  Updated: "bg-blue-100 text-blue-800",
  Deleted: "bg-red-100 text-red-800",
  Login: "bg-gray-100 text-gray-800",
  "Failed Login": "bg-red-100 text-red-800",
  "Password Reset": "bg-amber-100 text-amber-800",
  "Session Started": "bg-indigo-100 text-indigo-800",
  "Session Ended": "bg-purple-100 text-purple-800"
};

function toDateString(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function LogsPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // Filters
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("All");
  const [actionFilter, setActionFilter] = useState("All");
  const [userFilter, setUserFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Wait a moment after typing before searching
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Usernames for the User dropdown
  useEffect(() => {
    api
      .get("/logs/users")
      .then((response) => setUsers(response.data))
      .catch((err) => console.error("Failed to load log users:", err));
  }, [refreshKey]);

  // Load logs whenever a filter changes
  useEffect(() => {
    let ignore = false;

    async function loadLogs() {
      try {
        setLoading(true);
        setError("");

        const params = {};
        if (debouncedSearch) params.search = debouncedSearch;
        if (moduleFilter !== "All") params.module = moduleFilter;
        if (actionFilter !== "All") params.action = actionFilter;
        if (userFilter !== "All") params.username = userFilter;
        if (dateFrom) params.from = dateFrom;
        if (dateTo) params.to = dateTo;

        const response = await api.get("/logs", { params });
        if (!ignore) {
          setLogs(response.data.logs);
          setTotal(response.data.total);
        }
      } catch (err) {
        console.error("Failed to load logs:", err);
        if (!ignore) {
          setError(
            err.response?.data?.message || "Unable to load logs. Please check the server."
          );
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadLogs();
    return () => {
      ignore = true;
    };
  }, [
    debouncedSearch,
    moduleFilter,
    actionFilter,
    userFilter,
    dateFrom,
    dateTo,
    refreshKey
  ]);

  function setToday() {
    const today = toDateString(new Date());
    setDateFrom(today);
    setDateTo(today);
  }

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setModuleFilter("All");
    setActionFilter("All");
    setUserFilter("All");
    setDateFrom("");
    setDateTo("");
  }

  const hasFilters =
    search !== "" ||
    moduleFilter !== "All" ||
    actionFilter !== "All" ||
    userFilter !== "All" ||
    dateFrom !== "" ||
    dateTo !== "";

  return (
    <div>
      {/* Filters */}
      <div className="mb-4 grid gap-3 rounded-lg bg-white p-4 shadow md:grid-cols-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search description, user, or record"
          className="rounded border p-2 md:col-span-2"
        />
        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="rounded border p-2"
        >
          <option value="All">All modules</option>
          {MODULES.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="rounded border p-2"
        >
          <option value="All">All actions</option>
          {ACTIONS.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>

        <select
          value={userFilter}
          onChange={(e) => setUserFilter(e.target.value)}
          className="rounded border p-2"
        >
          <option value="All">All users</option>
          {users.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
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
        <div className="flex gap-2">
          <button
            type="button"
            onClick={setToday}
            className="flex-1 rounded bg-blue-600 p-2 text-white"
          >
            Today
          </button>
          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasFilters}
            className="flex-1 rounded bg-gray-500 p-2 text-white disabled:opacity-50"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm text-gray-600">
          {loading
            ? "Loading..."
            : `Showing ${logs.length} of ${total} matching entries${
                total > logs.length ? " (latest 500)" : ""
              }`}
        </p>
        <button
          type="button"
          onClick={() => setRefreshKey((key) => key + 1)}
          className="rounded bg-white px-3 py-1 text-sm shadow"
        >
          Refresh
        </button>
      </div>

      {error ? (
        <p className="text-red-600">{error}</p>
      ) : !loading && logs.length === 0 ? (
        <p>No log entries match the filters.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg bg-white shadow">
          <table className="w-full text-left">
            <thead className="bg-gray-200">
              <tr>
                <th className="p-3">Date and Time</th>
                <th className="p-3">User</th>
                <th className="p-3">Module</th>
                <th className="p-3">Action</th>
                <th className="p-3">Record</th>
                <th className="p-3">Description</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-t align-top">
                  <td className="whitespace-nowrap p-3">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="p-3">{log.username || "-"}</td>
                  <td className="p-3">{log.module}</td>
                  <td className="p-3">
                    <span
                      className={`whitespace-nowrap rounded px-2 py-1 text-sm ${
                        badgeColors[log.action] || "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="p-3">{log.record_ref || "-"}</td>
                  <td className="p-3">{log.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
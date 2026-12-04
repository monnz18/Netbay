import { useEffect, useState } from "react";
import api from "../services/api";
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
import { formatDateTime, toDateString } from "../lib/format";

const MODULES = ["Auth", "Units", "Customers", "Rates", "Sessions"];
const ACTIONS = [
  "Login",
  "Failed Login",
  "Login Locked",
  "Created",
  "Updated",
  "Deleted",
  "Password Reset",
  "Top-up",
  "Balance Adjusted",
  "Payment Collected",
  "Session Started",
  "Session Ended"
];

// The label is always shown, so colour only reinforces the meaning
const actionTones = {
  Created: "pill-ok",
  Updated: "pill-use",
  Deleted: "pill-bad",
  Login: "pill-neutral",
  "Failed Login": "pill-bad",
  "Login Locked": "pill-bad",
  "Password Reset": "pill-warn",
  "Top-up": "pill-ok",
  "Payment Collected": "pill-ok",
  "Balance Adjusted": "pill-warn",
  "Session Started": "pill-brand",
  "Session Ended": "pill-neutral"
};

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
      <FilterBar className="sm:grid-cols-2 xl:grid-cols-4">
        <Field label="Search" className="sm:col-span-2">
          <SearchInput
            label="Search description, user or record"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Description, user or record"
          />
        </Field>
        <Field label="Module">
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="input"
          >
            <option value="All">All modules</option>
            {MODULES.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </Field>
        <Field label="Action">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="input"
          >
            <option value="All">All actions</option>
            {ACTIONS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </Field>
        <Field label="User">
          <select
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            className="input"
          >
            <option value="All">All users</option>
            {users.map((u) => (
              <option key={u}>{u}</option>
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
        <div className="flex items-end gap-2">
          <Button onClick={setToday} icon="calendar">
            Today
          </Button>
          <Button variant="quiet" onClick={clearFilters} disabled={!hasFilters}>
            Clear
          </Button>
        </div>
      </FilterBar>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-fg-muted">
          {loading ? (
            "Loading..."
          ) : (
            <>
              Showing{" "}
              <span className="tnum font-medium text-fg-soft">{logs.length}</span> of{" "}
              <span className="tnum font-medium text-fg-soft">{total}</span> matching
              entries{total > logs.length ? " (latest 500)" : ""}
            </>
          )}
        </p>
        <Button
          size="sm"
          icon="refresh"
          onClick={() => setRefreshKey((key) => key + 1)}
        >
          Refresh
        </Button>
      </div>

      {error ? (
        <ErrorState onRetry={() => setRefreshKey((key) => key + 1)}>{error}</ErrorState>
      ) : loading && logs.length === 0 ? (
        <Loading label="Loading logs..." />
      ) : logs.length === 0 ? (
        <EmptyState
          icon="logs"
          title="No log entries match"
          action={
            hasFilters ? (
              <Button onClick={clearFilters} icon="close">
                Clear filters
              </Button>
            ) : undefined
          }
        >
          Actions taken in the system will be recorded here.
        </EmptyState>
      ) : (
        <TableWrap label="Audit log">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Date and time</th>
                <th scope="col">User</th>
                <th scope="col">Module</th>
                <th scope="col">Action</th>
                <th scope="col">Record</th>
                <th scope="col">Description</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="align-top">
                  <td className="whitespace-nowrap text-fg-soft">
                    {formatDateTime(log.created_at)}
                  </td>
                  <td className="font-medium">{log.username || "-"}</td>
                  <td className="text-fg-soft">{log.module}</td>
                  <td>
                    <span className={`pill ${actionTones[log.action] || "pill-neutral"}`}>
                      {log.action}
                    </span>
                  </td>
                  <td className="font-mono text-sm text-fg-soft">
                    {log.record_ref || "-"}
                  </td>
                  <td className="min-w-64 text-fg-soft">{log.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}
    </div>
  );
}

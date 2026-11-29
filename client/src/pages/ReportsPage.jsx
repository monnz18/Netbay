import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts";
import api from "../services/api";

function toDateString(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const peso = (value) => `₱${Number(value).toFixed(2)}`;

function ChartCard({ title, isEmpty, children }) {
  return (
    <div className="rounded-lg bg-white p-4 shadow">
      <h2 className="mb-4 text-xl font-semibold">{title}</h2>
      {isEmpty ? (
        <p className="py-10 text-center text-gray-500">
          No data for this range.
        </p>
      ) : (
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            {children}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export default function ReportsPage() {
  const [daily, setDaily] = useState([]);
  const [usage, setUsage] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [unitFilter, setUnitFilter] = useState("All");

  // Load the unit list once for the dropdown
  useEffect(() => {
    api
      .get("/units")
      .then((response) => setUnits(response.data))
      .catch((err) => console.error("Failed to load units:", err));
  }, []);

  // Reload reports whenever a filter changes
  useEffect(() => {
    let ignore = false;

    async function loadReports() {
      try {
        setLoading(true);
        setError("");

        const dateParams = {};
        if (dateFrom) dateParams.from = dateFrom;
        if (dateTo) dateParams.to = dateTo;

        const usageParams = { ...dateParams };
        if (unitFilter !== "All") usageParams.unit_id = unitFilter;

        const [d, u] = await Promise.all([
          api.get("/reports/daily-income", { params: dateParams }),
          api.get("/reports/unit-usage", { params: usageParams })
        ]);

        if (!ignore) {
          setDaily(d.data);
          setUsage(u.data);
        }
      } catch (err) {
        console.error("Failed to load reports:", err);
        if (!ignore) setError("Unable to load reports.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadReports();
    return () => {
      ignore = true;
    };
  }, [dateFrom, dateTo, unitFilter]);

  function setToday() {
    const today = toDateString(new Date());
    setDateFrom(today);
    setDateTo(today);
  }

  function setLast7Days() {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 6);
    setDateFrom(toDateString(start));
    setDateTo(toDateString(end));
  }

  function setThisMonth() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    setDateFrom(toDateString(start));
    setDateTo(toDateString(now));
  }

  function clearFilters() {
    setDateFrom("");
    setDateTo("");
    setUnitFilter("All");
  }

  const hasFilters = dateFrom !== "" || dateTo !== "" || unitFilter !== "All";

  const totalIncome = daily.reduce((sum, row) => sum + Number(row.total), 0);
  const totalTransactions = daily.reduce(
    (sum, row) => sum + Number(row.transactions),
    0
  );

  // Chart data (daily rows come newest first, so reverse for the chart)
  const dailyChart = [...daily].reverse().map((row) => ({
    date: row.income_date,
    total: Number(row.total)
  }));

  const unitChart = usage.map((row) => ({
    unit: row.unit_number,
    income: Number(row.total_income),
    hours: Math.round((Number(row.total_minutes) / 60) * 100) / 100
  }));

  const unitChartEmpty =
    unitChart.length === 0 ||
    unitChart.every((row) => row.income === 0 && row.hours === 0);

  return (
    <div className="grid gap-8">
      {/* Filters */}
      <div className="grid gap-3 rounded-lg bg-white p-4 shadow md:grid-cols-4">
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
        <select
          value={unitFilter}
          onChange={(e) => setUnitFilter(e.target.value)}
          className="rounded border p-2 md:col-span-2"
        >
          <option value="All">All units (unit tables and charts)</option>
          {units.map((unit) => (
            <option key={unit.id} value={unit.id}>
              {unit.unit_number}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-2 md:col-span-4">
          <button
            type="button"
            onClick={setToday}
            className="rounded bg-blue-600 px-3 py-2 text-white"
          >
            Today
          </button>
          <button
            type="button"
            onClick={setLast7Days}
            className="rounded bg-blue-600 px-3 py-2 text-white"
          >
            Last 7 days
          </button>
          <button
            type="button"
            onClick={setThisMonth}
            className="rounded bg-blue-600 px-3 py-2 text-white"
          >
            This month
          </button>
          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasFilters}
            className="rounded bg-gray-500 px-3 py-2 text-white disabled:opacity-50"
          >
            Clear filters
          </button>
        </div>
      </div>

      {loading ? (
        <p>Loading reports...</p>
      ) : error ? (
        <p className="text-red-600">{error}</p>
      ) : (
        <>
          <p className="text-sm text-gray-600">
            Total in range: {peso(totalIncome)} from {totalTransactions}{" "}
            transaction(s)
          </p>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="lg:col-span-2">
              <ChartCard
                title="Daily Income"
                isEmpty={dailyChart.length === 0}
              >
                <BarChart data={dailyChart}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis tickFormatter={(v) => `₱${v}`} />
                  <Tooltip formatter={(value) => [peso(value), "Income"]} />
                  <Bar dataKey="total" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartCard>
            </div>

            <ChartCard title="Income per Unit" isEmpty={unitChartEmpty}>
              <BarChart data={unitChart}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="unit" />
                <YAxis tickFormatter={(v) => `₱${v}`} />
                <Tooltip formatter={(value) => [peso(value), "Income"]} />
                <Bar dataKey="income" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartCard>

            <ChartCard title="Hours Used per Unit" isEmpty={unitChartEmpty}>
              <BarChart data={unitChart}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="unit" />
                <YAxis />
                <Tooltip formatter={(value) => [`${value} hr`, "Usage"]} />
                <Bar dataKey="hours" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartCard>
          </div>

          {/* Tables */}
          <div className="overflow-x-auto rounded-lg bg-white shadow">
            <h2 className="p-4 text-xl font-semibold">Daily Income</h2>
            <table className="w-full text-left">
              <thead className="bg-gray-200">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Transactions</th>
                  <th className="p-3">Total Income</th>
                </tr>
              </thead>
              <tbody>
                {daily.length === 0 ? (
                  <tr>
                    <td className="p-3" colSpan="3">
                      No payments in this range.
                    </td>
                  </tr>
                ) : (
                  daily.map((row) => (
                    <tr key={row.income_date} className="border-t">
                      <td className="p-3">{row.income_date}</td>
                      <td className="p-3">{row.transactions}</td>
                      <td className="p-3">{peso(row.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto rounded-lg bg-white shadow">
            <h2 className="p-4 text-xl font-semibold">Unit Usage</h2>
            <table className="w-full text-left">
              <thead className="bg-gray-200">
                <tr>
                  <th className="p-3">Unit</th>
                  <th className="p-3">Sessions</th>
                  <th className="p-3">Total Minutes</th>
                  <th className="p-3">Income</th>
                </tr>
              </thead>
              <tbody>
                {usage.length === 0 ? (
                  <tr>
                    <td className="p-3" colSpan="4">
                      No units found.
                    </td>
                  </tr>
                ) : (
                  usage.map((row) => (
                    <tr key={row.id} className="border-t">
                      <td className="p-3">{row.unit_number}</td>
                      <td className="p-3">{row.total_sessions}</td>
                      <td className="p-3">{row.total_minutes}</td>
                      <td className="p-3">{peso(row.total_income)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
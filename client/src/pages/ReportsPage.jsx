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
import Icon from "../components/Icon";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  FilterBar,
  Loading,
  TableWrap
} from "../components/ui";
import { formatDate, peso, toDateString } from "../lib/format";

// Colours for the charts (same hues as the theme tokens)
const COLORS = { income: "#a78bfa", perUnit: "#34d399", hours: "#fbbf24" };

const tooltipProps = {
  contentStyle: {
    background: "#181b2e",
    border: "1px solid #373d63",
    borderRadius: 10,
    color: "#eceefa"
  },
  labelStyle: { color: "#c5cae6" },
  itemStyle: { color: "#eceefa" },
  cursor: { fill: "rgba(255,255,255,0.05)" }
};

const PRESETS = [
  { key: "today", label: "Today" },
  { key: "week", label: "Last 7 days" },
  { key: "month", label: "This month" }
];

function rangeFor(key) {
  const end = new Date();
  const start = new Date();
  if (key === "week") start.setDate(end.getDate() - 6);
  if (key === "month") start.setDate(1);
  return { from: toDateString(start), to: toDateString(end) };
}

function ChartCard({ title, summary, isEmpty, children }) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {isEmpty ? (
        <p className="py-12 text-center text-fg-muted">No data for this range.</p>
      ) : (
        <div role="img" aria-label={summary} className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            {children}
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

function Kpi({ label, value, tone = "" }) {
  return (
    <div className="card p-4">
      <p className="mb-1 text-sm font-medium text-fg-muted">{label}</p>
      <p className={`tnum font-mono text-3xl font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

export default function ReportsPage() {
  const [daily, setDaily] = useState([]);
  const [usage, setUsage] = useState([]);
  const [units, setUnits] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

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

        const [d, u, p] = await Promise.all([
          api.get("/reports/daily-income", { params: dateParams }),
          api.get("/reports/unit-usage", { params: usageParams }),
          // The prepaid summary is optional: if it fails, the rest of the page still loads
          api.get("/reports/payment-summary", { params: dateParams }).catch((err) => {
            console.error("Failed to load payment summary:", err);
            return { data: null };
          })
        ]);

        if (!ignore) {
          setDaily(d.data);
          setUsage(u.data);
          setSummary(p.data);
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
  }, [dateFrom, dateTo, unitFilter, reloadKey]);

  function applyPreset(key) {
    const { from, to } = rangeFor(key);
    setDateFrom(from);
    setDateTo(to);
  }

  function clearFilters() {
    setDateFrom("");
    setDateTo("");
    setUnitFilter("All");
  }

  const hasFilters = dateFrom !== "" || dateTo !== "" || unitFilter !== "All";
  const activePreset = PRESETS.find((preset) => {
    const { from, to } = rangeFor(preset.key);
    return from === dateFrom && to === dateTo;
  })?.key;

  const totalIncome = daily.reduce((sum, row) => sum + Number(row.total), 0);
  const totalTransactions = daily.reduce(
    (sum, row) => sum + Number(row.transactions),
    0
  );
  const average = totalTransactions ? totalIncome / totalTransactions : 0;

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
    <div className="grid gap-6">
      <FilterBar className="sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1.5fr]">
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
        <Field label="Unit (unit tables and charts)" className="sm:col-span-2 xl:col-span-1">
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

        <div
          role="group"
          aria-label="Quick date ranges"
          className="flex flex-wrap gap-2 sm:col-span-2 xl:col-span-3"
        >
          {PRESETS.map((preset) => (
            <Button
              key={preset.key}
              size="sm"
              icon="calendar"
              aria-pressed={activePreset === preset.key}
              onClick={() => applyPreset(preset.key)}
            >
              {preset.label}
            </Button>
          ))}
          <Button size="sm" variant="quiet" onClick={clearFilters} disabled={!hasFilters}>
            Clear filters
          </Button>
        </div>
      </FilterBar>

      {loading ? (
        <Loading label="Loading reports..." />
      ) : error ? (
        <ErrorState onRetry={() => setReloadKey((key) => key + 1)}>{error}</ErrorState>
      ) : (
        <>
          <section aria-label="Totals" className="grid gap-4 sm:grid-cols-3">
            <Kpi label="Total income" value={peso(totalIncome)} tone="text-ok" />
            <Kpi label="Transactions" value={totalTransactions} />
            <Kpi label="Average per transaction" value={peso(average)} />
          </section>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="lg:col-span-2">
              <ChartCard
                title="Daily income"
                summary={`Bar chart of daily income across ${dailyChart.length} day(s). The same figures are in the Daily income table below.`}
                isEmpty={dailyChart.length === 0}
              >
                <BarChart data={dailyChart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tickLine={false} />
                  <YAxis tickFormatter={(v) => `₱${v}`} tickLine={false} axisLine={false} />
                  <Tooltip {...tooltipProps} formatter={(value) => [peso(value), "Income"]} />
                  <Bar dataKey="total" fill={COLORS.income} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ChartCard>
            </div>

            <ChartCard
              title="Income per unit"
              summary={`Bar chart of income for ${unitChart.length} unit(s). The same figures are in the Unit usage table below.`}
              isEmpty={unitChartEmpty}
            >
              <BarChart data={unitChart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="unit" tickLine={false} />
                <YAxis tickFormatter={(v) => `₱${v}`} tickLine={false} axisLine={false} />
                <Tooltip {...tooltipProps} formatter={(value) => [peso(value), "Income"]} />
                <Bar dataKey="income" fill={COLORS.perUnit} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ChartCard>

            <ChartCard
              title="Hours used per unit"
              summary={`Bar chart of hours used for ${unitChart.length} unit(s). Minutes per unit are in the Unit usage table below.`}
              isEmpty={unitChartEmpty}
            >
              <BarChart data={unitChart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="unit" tickLine={false} />
                <YAxis tickLine={false} axisLine={false} />
                <Tooltip {...tooltipProps} formatter={(value) => [`${value} hr`, "Usage"]} />
                <Bar dataKey="hours" fill={COLORS.hours} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ChartCard>
          </div>

          {/* Prepaid balances and how payments were made */}
          {summary && (
            <section aria-label="Prepaid balances" className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Kpi
                  label={`Top-ups received (${summary.topups.count})`}
                  value={peso(summary.topups.total)}
                  tone="text-brand-soft"
                />
                <Kpi
                  label="Prepaid balance owed to customers"
                  value={peso(summary.prepaid_outstanding)}
                  tone="text-warn"
                />
                <Kpi
                  label="Unpaid, still to collect"
                  value={peso(summary.unpaid_outstanding)}
                  tone={Number(summary.unpaid_outstanding) > 0 ? "text-warn" : "text-ok"}
                />
                <div className="card p-4 text-sm text-fg-muted">
                  Top-ups are not counted as income. Income is counted when the
                  time is used, so nothing is counted twice.
                </div>
              </div>
              {summary.methods.length > 0 && (
                <TableWrap label="Income by payment method">
                  <table className="table">
                    <thead>
                      <tr>
                        <th scope="col">Payment method</th>
                        <th scope="col" className="num">Sessions</th>
                        <th scope="col" className="num">From balance</th>
                        <th scope="col" className="num">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.methods.map((row) => (
                        <tr key={row.method}>
                          <td className="font-medium">{row.method}</td>
                          <td className="num">{row.transactions}</td>
                          <td className="num">{peso(row.from_balance)}</td>
                          <td className="num text-ok">{peso(row.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableWrap>
              )}
            </section>
          )}

          {/* Tables (also the accessible version of the charts) */}
          <section>
            <h2 className="mb-3 text-lg font-semibold">Daily income</h2>
            {daily.length === 0 ? (
              <EmptyState icon="reports" title="No payments in this range">
                Try a wider date range.
              </EmptyState>
            ) : (
              <TableWrap label="Daily income">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col" className="num">Transactions</th>
                      <th scope="col" className="num">Total income</th>
                    </tr>
                  </thead>
                  <tbody>
                    {daily.map((row) => (
                      <tr key={row.income_date}>
                        <td>
                          <span className="inline-flex items-center gap-2">
                            <Icon name="calendar" className="h-4 w-4 text-fg-muted" />
                            {formatDate(row.income_date)}
                          </span>
                        </td>
                        <td className="num">{row.transactions}</td>
                        <td className="num text-ok">{peso(row.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold">Unit usage</h2>
            {usage.length === 0 ? (
              <EmptyState icon="units" title="No units found" />
            ) : (
              <TableWrap label="Unit usage">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Unit</th>
                      <th scope="col" className="num">Sessions</th>
                      <th scope="col" className="num">Total minutes</th>
                      <th scope="col" className="num">Income</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usage.map((row) => (
                      <tr key={row.id}>
                        <td className="font-display font-semibold">{row.unit_number}</td>
                        <td className="num">{row.total_sessions}</td>
                        <td className="num">{row.total_minutes}</td>
                        <td className="num text-ok">{peso(row.total_income)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            )}
          </section>
        </>
      )}
    </div>
  );
}

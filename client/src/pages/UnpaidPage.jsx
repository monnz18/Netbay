import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { Drawer } from "../components/Dialogs";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  Loading,
  Notice,
  ResultCount,
  SearchInput,
  TableWrap
} from "../components/ui";
import { formatDateTime, peso } from "../lib/format";

export default function UnpaidPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState("");

  // Collect panel
  const [target, setTarget] = useState(null);
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  async function load() {
    try {
      setLoading(true);
      setError("");
      const response = await api.get("/payments/unpaid");
      setRows(response.data);
    } catch (err) {
      console.error("Failed to load unpaid payments:", err);
      setError("Unable to load unpaid sessions. Please check the server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openCollect(row) {
    setTarget(row);
    setAmount(String(Number(row.outstanding)));
    setFormError("");
  }

  function closeCollect() {
    setTarget(null);
    setFormError("");
  }

  async function handleCollect(event) {
    event.preventDefault();
    try {
      setSaving(true);
      setFormError("");
      const response = await api.post(`/payments/${target.id}/collect`, {
        amount: Number(amount)
      });
      const left = Number(response.data.outstanding);
      setNotice({
        tone: "success",
        text:
          left === 0
            ? `${target.full_name} is fully paid for ${target.unit_number}.`
            : `Recorded. ${target.full_name} still owes ${peso(left)} for ${target.unit_number}.`
      });
      closeCollect();
      await load();
    } catch (err) {
      setFormError(err.response?.data?.message || "Unable to record the payment.");
    } finally {
      setSaving(false);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      `${row.full_name} ${row.account_number} ${row.unit_number}`.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const totalOwed = rows.reduce((sum, row) => sum + Number(row.outstanding), 0);
  const customersOwing = new Set(rows.map((row) => row.customer_id)).size;

  return (
    <div>
      <section aria-label="Totals" className="mb-6 grid gap-4 sm:grid-cols-2">
        <div className="card p-4">
          <p className="mb-1 text-sm font-medium text-fg-muted">Still to collect</p>
          <p className={`tnum font-mono text-3xl font-semibold ${totalOwed > 0 ? "text-warn" : "text-ok"}`}>
            {peso(totalOwed)}
          </p>
        </div>
        <div className="card p-4">
          <p className="mb-1 text-sm font-medium text-fg-muted">Customers who owe</p>
          <p className="tnum font-mono text-3xl font-semibold">{customersOwing}</p>
        </div>
      </section>

      {notice && (
        <Notice tone={notice.tone} className="mb-4" onDismiss={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_auto]">
        <Field label="Search">
          <SearchInput
            label="Search by customer, account number or unit"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Customer, account no. or unit"
          />
        </Field>
        <div className="flex items-end">
          <Button variant="quiet" onClick={() => setSearch("")} disabled={search === ""}>
            Clear
          </Button>
        </div>
      </div>

      {loading ? (
        <Loading label="Loading unpaid sessions..." />
      ) : error ? (
        <ErrorState onRetry={load}>{error}</ErrorState>
      ) : rows.length === 0 ? (
        <EmptyState icon="check" title="Nothing to collect">
          Every ended session has been paid. Money still owed shows up here when a
          session ends and the customer has not paid yet.
        </EmptyState>
      ) : (
        <>
          <ResultCount shown={filtered.length} total={rows.length} noun="unpaid sessions" />
          {filtered.length === 0 ? (
            <EmptyState
              title="No unpaid sessions match"
              action={
                <Button onClick={() => setSearch("")} icon="close">
                  Clear search
                </Button>
              }
            >
              Check the spelling or try the account number.
            </EmptyState>
          ) : (
            <TableWrap label="Unpaid sessions">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Customer</th>
                    <th scope="col">Unit</th>
                    <th scope="col">Ended</th>
                    <th scope="col" className="num">Session total</th>
                    <th scope="col" className="num">From balance</th>
                    <th scope="col" className="num">Collected</th>
                    <th scope="col" className="num">Still owed</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <span className="font-medium">{row.full_name}</span>
                        <span className="tnum block font-mono text-xs text-brand-soft">
                          {row.account_number}
                        </span>
                      </td>
                      <td className="font-display font-semibold">{row.unit_number}</td>
                      <td className="whitespace-nowrap text-fg-soft">
                        {formatDateTime(row.end_time)}
                      </td>
                      <td className="num">{peso(row.amount)}</td>
                      <td className="num text-fg-soft">{peso(row.paid_from_balance)}</td>
                      <td className="num text-fg-soft">{peso(row.cash_collected)}</td>
                      <td className="num font-semibold text-warn">{peso(row.outstanding)}</td>
                      <td>
                        <div className="flex justify-end">
                          <Button
                            size="sm"
                            variant="primary"
                            icon="wallet"
                            onClick={() => openCollect(row)}
                            aria-label={`Collect payment from ${row.full_name} for ${row.unit_number}`}
                          >
                            Collect
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </>
      )}

      <Drawer
        open={target !== null}
        onClose={closeCollect}
        title="Collect payment"
        description={target ? `${target.account_number} - ${target.full_name}, ${target.unit_number}` : undefined}
      >
        {target && (
          <form onSubmit={handleCollect} className="grid gap-5">
            <div className="rounded-xl border border-line bg-raised p-4">
              <p className="text-sm text-fg-muted">Still owed</p>
              <p className="tnum font-mono text-3xl font-semibold text-warn">
                {peso(target.outstanding)}
              </p>
            </div>

            <Field
              label="Amount received (PHP)"
              required
              hint="Change it if the customer is paying only part of it."
            >
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max={Number(target.outstanding)}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                data-autofocus
                className="input font-mono"
              />
            </Field>

            {Number(amount) > 0 && Number(amount) <= Number(target.outstanding) && (
              <p className="text-sm text-fg-soft">
                {Number(amount) === Number(target.outstanding)
                  ? "This marks the session as fully paid."
                  : `Still owed after this: ${peso(Number(target.outstanding) - Number(amount))}`}
              </p>
            )}

            {formError && <Notice tone="error">{formError}</Notice>}

            <div className="flex gap-2">
              <Button type="submit" variant="primary" loading={saving} className="flex-1">
                {saving ? "Saving..." : "Record payment"}
              </Button>
              <Button onClick={closeCollect}>Cancel</Button>
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
}

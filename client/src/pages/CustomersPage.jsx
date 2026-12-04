import { useEffect, useState } from "react";
import api from "../services/api";
import { peso } from "../lib/format";
import { ConfirmDialog, Drawer } from "../components/Dialogs";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  FilterBar,
  Loading,
  Notice,
  PasswordInput,
  ResultCount,
  SearchInput,
  TableWrap
} from "../components/ui";

const emptyForm = {
  full_name: "",
  contact_number: "",
  email: "",
  password: ""
};

const QUICK_AMOUNTS = [50, 100, 200, 500];
const METHODS = ["Cash", "GCash", "Other"];

export default function CustomersPage({ user }) {
  const isAdmin = user?.role === "admin";
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);

  // Add / edit panel
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Password reset panel
  const [resetCustomer, setResetCustomer] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState("");

  // Top-up / balance correction panel
  const [topupCustomer, setTopupCustomer] = useState(null);
  const [topupMode, setTopupMode] = useState("topup");
  const [topupAmount, setTopupAmount] = useState("");
  const [topupMethod, setTopupMethod] = useState("Cash");
  const [topupNote, setTopupNote] = useState("");
  const [topupBusy, setTopupBusy] = useState(false);
  const [topupError, setTopupError] = useState("");

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Filters
  const [search, setSearch] = useState("");

  async function loadCustomers() {
    try {
      setLoading(true);
      setError("");
      const response = await api.get("/customers");
      setCustomers(response.data);
    } catch (err) {
      console.error("Failed to load customers:", err);
      setError("Unable to load customers. Please check the server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCustomers();
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError("");
    setDrawerOpen(true);
  }

  function handleEdit(customer) {
    setEditingId(customer.id);
    setForm({
      full_name: customer.full_name,
      contact_number: customer.contact_number || "",
      email: customer.email || "",
      password: ""
    });
    setFormError("");
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setEditingId(null);
    setForm(emptyForm);
    setFormError("");
  }

  async function handleSave(event) {
    event.preventDefault();
    try {
      setSaving(true);
      setFormError("");
      if (editingId !== null) {
        // Password is not part of editing
        const { full_name, contact_number, email } = form;
        await api.put(`/customers/${editingId}`, {
          full_name,
          contact_number,
          email
        });
        setNotice({ tone: "success", text: "Customer updated successfully." });
      } else {
        const response = await api.post("/customers", form);
        setNotice({
          tone: "success",
          text: `Customer saved successfully. Account number: ${response.data.account_number}`
        });
      }
      closeDrawer();
      await loadCustomers();
    } catch (err) {
      setFormError(err.response?.data?.message || "Unable to save changes.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      setNotice(null);
      await api.delete(`/customers/${deleteTarget.id}`);
      if (editingId === deleteTarget.id) closeDrawer();
      if (resetCustomer?.id === deleteTarget.id) closeReset();
      setNotice({ tone: "success", text: "Customer deleted successfully." });
      await loadCustomers();
    } catch (err) {
      setNotice({
        tone: "error",
        text: err.response?.data?.message || "Failed to delete customer."
      });
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  function openTopup(customer) {
    setTopupCustomer(customer);
    setTopupMode("topup");
    setTopupAmount("");
    setTopupMethod("Cash");
    setTopupNote("");
    setTopupError("");
  }

  function closeTopup() {
    setTopupCustomer(null);
    setTopupError("");
  }

  async function handleTopup(event) {
    event.preventDefault();
    try {
      setTopupBusy(true);
      setTopupError("");
      const amount = Number(topupAmount);
      const response =
        topupMode === "topup"
          ? await api.post(`/customers/${topupCustomer.id}/topup`, {
              amount,
              method: topupMethod
            })
          : await api.post(`/customers/${topupCustomer.id}/adjust`, {
              amount,
              note: topupNote
            });
      setNotice({
        tone: "success",
        text: `${topupMode === "topup" ? "Topped up" : "Balance corrected for"} ${
          topupCustomer.full_name
        }. New balance ${peso(response.data.balance)}.`
      });
      closeTopup();
      await loadCustomers();
    } catch (err) {
      setTopupError(err.response?.data?.message || "Unable to update the balance.");
    } finally {
      setTopupBusy(false);
    }
  }

  function openReset(customer) {
    setResetCustomer(customer);
    setNewPassword("");
    setResetError("");
  }

  function closeReset() {
    setResetCustomer(null);
    setNewPassword("");
    setResetError("");
  }

  async function handleReset(event) {
    event.preventDefault();
    try {
      setResetting(true);
      setResetError("");
      await api.post(`/customers/${resetCustomer.id}/reset-password`, {
        new_password: newPassword
      });
      setNotice({
        tone: "success",
        text: `Password reset for ${resetCustomer.full_name}.`
      });
      closeReset();
      await loadCustomers();
    } catch (err) {
      setResetError(err.response?.data?.message || "Failed to reset password.");
    } finally {
      setResetting(false);
    }
  }

  const filteredCustomers = customers.filter((customer) => {
    const text = [
      customer.full_name,
      customer.account_number,
      customer.contact_number,
      customer.email
    ]
      .join(" ")
      .toLowerCase();
    return text.includes(search.trim().toLowerCase());
  });

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button variant="primary" icon="plus" onClick={openCreate}>
          Add customer
        </Button>
      </div>

      {notice && (
        <Notice
          tone={notice.tone}
          className="mb-4"
          onDismiss={() => setNotice(null)}
        >
          {notice.text}
        </Notice>
      )}

      <FilterBar className="sm:grid-cols-[1fr_auto]">
        <Field label="Search">
          <SearchInput
            label="Search name, account number, contact or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, account no., contact or email"
          />
        </Field>
        <div className="flex items-end">
          <Button variant="quiet" onClick={() => setSearch("")} disabled={search === ""}>
            Clear
          </Button>
        </div>
      </FilterBar>

      {loading ? (
        <Loading label="Loading customers..." />
      ) : error ? (
        <ErrorState onRetry={loadCustomers}>{error}</ErrorState>
      ) : customers.length === 0 ? (
        <EmptyState
          icon="customers"
          title="No customers found"
          action={
            <Button variant="primary" icon="plus" onClick={openCreate}>
              Add your first customer
            </Button>
          }
        >
          Customers get an account number and a password to log in at their unit.
        </EmptyState>
      ) : (
        <>
          <ResultCount
            shown={filteredCustomers.length}
            total={customers.length}
            noun="customers"
          />
          {filteredCustomers.length === 0 ? (
            <EmptyState
              title="No customers match"
              action={
                <Button onClick={() => setSearch("")} icon="close">
                  Clear search
                </Button>
              }
            >
              Check the spelling or try the account number.
            </EmptyState>
          ) : (
            <TableWrap label="Customers">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Account no.</th>
                    <th scope="col">Name</th>
                    <th scope="col">Contact</th>
                    <th scope="col">Email</th>
                    <th scope="col" className="num">Balance</th>
                    <th scope="col" className="num">Owes</th>
                    <th scope="col">Password</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.map((customer) => (
                    <tr key={customer.id}>
                      <td className="tnum whitespace-nowrap font-mono text-brand-soft">
                        {customer.account_number || "-"}
                      </td>
                      <td className="font-medium">{customer.full_name}</td>
                      <td className="text-fg-soft">{customer.contact_number || "-"}</td>
                      <td className="break-all text-fg-soft">{customer.email || "-"}</td>
                      <td className="num font-medium">
                        <span className={Number(customer.balance) > 0 ? "text-ok" : "text-fg-muted"}>
                          {peso(customer.balance)}
                        </span>
                      </td>
                      <td className="num font-medium">
                        {Number(customer.unpaid) > 0 ? (
                          <span className="text-warn">{peso(customer.unpaid)}</span>
                        ) : (
                          <span className="text-fg-muted">-</span>
                        )}
                      </td>
                      <td>
                        {Number(customer.has_password) === 1 ? (
                          <span className="pill pill-ok">
                            <span className="dot" aria-hidden="true" />
                            Set
                          </span>
                        ) : (
                          <span className="pill pill-warn">
                            <span className="dot" aria-hidden="true" />
                            Not set
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            icon="wallet"
                            onClick={() => openTopup(customer)}
                            aria-label={`Top up ${customer.full_name}`}
                          >
                            Top up
                          </Button>
                          <Button
                            size="sm"
                            icon="edit"
                            onClick={() => handleEdit(customer)}
                            aria-label={`Edit ${customer.full_name}`}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            icon="key"
                            onClick={() => openReset(customer)}
                            aria-label={`Reset password for ${customer.full_name}`}
                          >
                            Reset password
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            icon="trash"
                            onClick={() => setDeleteTarget(customer)}
                            aria-label={`Delete ${customer.full_name}`}
                          >
                            Delete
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

      {/* Add / edit */}
      <Drawer
        open={drawerOpen}
        onClose={closeDrawer}
        title={editingId !== null ? "Edit customer" : "Add customer"}
        description={
          editingId !== null
            ? "Passwords are changed with Reset password."
            : "An account number is generated when you save."
        }
      >
        <form onSubmit={handleSave} className="grid gap-5">
          <Field label="Full name" required>
            <input
              name="full_name"
              value={form.full_name}
              onChange={handleChange}
              required
              autoComplete="off"
              data-autofocus
              className="input"
            />
          </Field>
          <Field label="Contact number">
            <input
              name="contact_number"
              type="tel"
              inputMode="tel"
              value={form.contact_number}
              onChange={handleChange}
              autoComplete="off"
              className="input"
            />
          </Field>
          <Field label="Email">
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              autoComplete="off"
              className="input"
            />
          </Field>
          {editingId === null && (
            <Field label="Password" required hint="6 to 72 characters.">
              <PasswordInput
                name="password"
                value={form.password}
                onChange={handleChange}
                required
                minLength={6}
                maxLength={72}
                autoComplete="new-password"
              />
            </Field>
          )}

          {formError && <Notice tone="error">{formError}</Notice>}

          <div className="flex gap-2">
            <Button type="submit" variant="primary" loading={saving} className="flex-1">
              {saving
                ? "Saving..."
                : editingId !== null
                ? "Update customer"
                : "Save customer"}
            </Button>
            <Button onClick={closeDrawer}>Cancel</Button>
          </div>
        </form>
      </Drawer>

      {/* Reset password */}
      <Drawer
        open={resetCustomer !== null}
        onClose={closeReset}
        title="Reset password"
        description={
          resetCustomer
            ? `${resetCustomer.account_number} - ${resetCustomer.full_name}`
            : undefined
        }
      >
        <form onSubmit={handleReset} className="grid gap-5">
          <Field
            label="New password"
            required
            hint="6 to 72 characters. The current password cannot be viewed. Setting a new one replaces it."
          >
            <PasswordInput
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={6}
              maxLength={72}
              autoComplete="new-password"
              data-autofocus
            />
          </Field>

          {resetError && <Notice tone="error">{resetError}</Notice>}

          <div className="flex gap-2">
            <Button type="submit" variant="primary" loading={resetting} className="flex-1">
              {resetting ? "Resetting..." : "Set new password"}
            </Button>
            <Button onClick={closeReset}>Cancel</Button>
          </div>
        </form>
      </Drawer>

      {/* Top up / correct balance */}
      <Drawer
        open={topupCustomer !== null}
        onClose={closeTopup}
        title={topupMode === "topup" ? "Top up balance" : "Correct balance"}
        description={
          topupCustomer
            ? `${topupCustomer.account_number} - ${topupCustomer.full_name}`
            : undefined
        }
      >
        {topupCustomer && (
          <form onSubmit={handleTopup} className="grid gap-5">
            <div className="rounded-xl border border-line bg-raised p-4">
              <p className="text-sm text-fg-muted">Current balance</p>
              <p className="tnum font-mono text-3xl font-semibold text-ok">
                {peso(topupCustomer.balance)}
              </p>
            </div>

            {isAdmin && (
              <div role="group" aria-label="Type of change" className="flex gap-2">
                <Button
                  size="sm"
                  aria-pressed={topupMode === "topup"}
                  onClick={() => setTopupMode("topup")}
                >
                  Top up
                </Button>
                <Button
                  size="sm"
                  aria-pressed={topupMode === "adjust"}
                  onClick={() => setTopupMode("adjust")}
                >
                  Correct balance
                </Button>
              </div>
            )}

            {topupMode === "topup" && (
              <div role="group" aria-label="Quick amounts" className="flex flex-wrap gap-2">
                {QUICK_AMOUNTS.map((amount) => (
                  <Button
                    key={amount}
                    size="sm"
                    aria-pressed={Number(topupAmount) === amount}
                    onClick={() => setTopupAmount(String(amount))}
                  >
                    {peso(amount)}
                  </Button>
                ))}
              </div>
            )}

            <Field
              label={topupMode === "topup" ? "Amount received (PHP)" : "Change (PHP)"}
              required
              hint={
                topupMode === "topup"
                  ? "From PHP 1 to PHP 50,000."
                  : "Use a minus sign to take money off, for example -50."
              }
            >
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min={topupMode === "topup" ? "1" : undefined}
                max="50000"
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                required
                data-autofocus
                className="input font-mono"
              />
            </Field>

            {topupMode === "topup" ? (
              <Field label="Paid by" required>
                <select
                  value={topupMethod}
                  onChange={(e) => setTopupMethod(e.target.value)}
                  className="input"
                >
                  {METHODS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </Field>
            ) : (
              <Field label="Reason" required hint="Saved in the logs. 3 to 200 characters.">
                <input
                  value={topupNote}
                  onChange={(e) => setTopupNote(e.target.value)}
                  required
                  minLength={3}
                  maxLength={200}
                  autoComplete="off"
                  className="input"
                />
              </Field>
            )}

            {Number(topupAmount) !== 0 && topupAmount !== "" && (
              <p className="text-sm text-fg-soft">
                New balance:{" "}
                <span className="tnum font-mono font-semibold text-ok">
                  {peso(Number(topupCustomer.balance) + Number(topupAmount))}
                </span>
              </p>
            )}

            {topupError && <Notice tone="error">{topupError}</Notice>}

            <div className="flex gap-2">
              <Button type="submit" variant="primary" loading={topupBusy} className="flex-1">
                {topupBusy
                  ? "Saving..."
                  : topupMode === "topup"
                  ? "Add to balance"
                  : "Apply correction"}
              </Button>
              <Button onClick={closeTopup}>Cancel</Button>
            </div>
          </form>
        )}
      </Drawer>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget ? `Delete ${deleteTarget.full_name}?` : "Delete customer?"}
        confirmLabel="Delete customer"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      >
        <p>This removes the customer account. This cannot be undone.</p>
      </ConfirmDialog>
    </div>
  );
}

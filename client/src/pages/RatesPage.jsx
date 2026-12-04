import { useEffect, useState } from "react";
import api from "../services/api";
import { ConfirmDialog, Drawer } from "../components/Dialogs";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  Loading,
  Notice,
  TableWrap
} from "../components/ui";
import { formatDate, peso } from "../lib/format";

const emptyForm = { name: "", hourly_rate: "" };

export default function RatesPage() {
  const [rates, setRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function loadRates() {
    try {
      setLoading(true);
      setError("");
      const response = await api.get("/rates");
      setRates(response.data);
    } catch (err) {
      console.error("Failed to load rates:", err);
      setError("Unable to load rates. Please check the server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRates();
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

  function handleEdit(rate) {
    setEditingId(rate.id);
    setForm({
      name: rate.name,
      hourly_rate: String(rate.hourly_rate)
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
      const rateData = {
        name: form.name,
        hourly_rate: Number(form.hourly_rate)
      };
      if (editingId !== null) {
        await api.put(`/rates/${editingId}`, rateData);
        setNotice({ tone: "success", text: "Rate updated successfully." });
      } else {
        await api.post("/rates", rateData);
        setNotice({ tone: "success", text: "Rate saved successfully." });
      }
      closeDrawer();
      await loadRates();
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
      await api.delete(`/rates/${deleteTarget.id}`);
      if (editingId === deleteTarget.id) closeDrawer();
      setNotice({ tone: "success", text: "Rate deleted successfully." });
      await loadRates();
    } catch (err) {
      setNotice({
        tone: "error",
        text: err.response?.data?.message || "Failed to delete rate."
      });
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button variant="primary" icon="plus" onClick={openCreate}>
          Add rate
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

      {loading ? (
        <Loading label="Loading rates..." />
      ) : error ? (
        <ErrorState onRetry={loadRates}>{error}</ErrorState>
      ) : rates.length === 0 ? (
        <EmptyState
          icon="rates"
          title="No rates found"
          action={
            <Button variant="primary" icon="plus" onClick={openCreate}>
              Add your first rate
            </Button>
          }
        >
          A rate is the hourly price a unit is billed at. Add one before adding units.
        </EmptyState>
      ) : (
        <TableWrap label="Rates">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col" className="num">Hourly rate</th>
                <th scope="col">Effective from</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rates.map((rate) => (
                <tr key={rate.id}>
                  <td className="font-medium">{rate.name}</td>
                  <td className="num text-ok">{peso(rate.hourly_rate)}</td>
                  <td className="text-fg-soft">{formatDate(rate.effective_from)}</td>
                  <td>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        size="sm"
                        icon="edit"
                        onClick={() => handleEdit(rate)}
                        aria-label={`Edit ${rate.name}`}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        icon="trash"
                        onClick={() => setDeleteTarget(rate)}
                        aria-label={`Delete ${rate.name}`}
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

      <Drawer
        open={drawerOpen}
        onClose={closeDrawer}
        title={editingId !== null ? "Edit rate" : "Add rate"}
        description="Sessions already running keep the rate they started with."
      >
        <form onSubmit={handleSave} className="grid gap-5">
          <Field label="Rate name" required hint="For example Regular or VIP.">
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              required
              autoComplete="off"
              data-autofocus
              className="input"
            />
          </Field>
          <Field label="Hourly rate (PHP)" required>
            <input
              name="hourly_rate"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={form.hourly_rate}
              onChange={handleChange}
              required
              className="input font-mono"
            />
          </Field>

          {formError && <Notice tone="error">{formError}</Notice>}

          <div className="flex gap-2">
            <Button type="submit" variant="primary" loading={saving} className="flex-1">
              {saving ? "Saving..." : editingId !== null ? "Update rate" : "Save rate"}
            </Button>
            <Button onClick={closeDrawer}>Cancel</Button>
          </div>
        </form>
      </Drawer>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget ? `Delete rate "${deleteTarget.name}"?` : "Delete rate?"}
        confirmLabel="Delete rate"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      >
        <p>
          This removes the rate. A rate that units or past sessions still use cannot
          be deleted. This cannot be undone.
        </p>
      </ConfirmDialog>
    </div>
  );
}

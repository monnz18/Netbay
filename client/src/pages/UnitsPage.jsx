import { useEffect, useState } from "react";
import api from "../services/api";
import Icon from "../components/Icon";
import StatusBadge from "../components/StatusBadge";
import { ConfirmDialog, Drawer } from "../components/Dialogs";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  FilterBar,
  Loading,
  Notice,
  ResultCount,
  SearchInput,
  TableWrap
} from "../components/ui";
import { peso, unitType } from "../lib/format";

const TYPES = ["PC", "Console", "Arcade"];
const TYPE_ICON = { PC: "units", Console: "gamepad", Arcade: "bolt" };

const emptyForm = {
  unit_type: "PC",
  unit_number: "",
  specifications: "",
  status: "Available",
  rate_id: ""
};

export default function UnitsPage() {
  const [units, setUnits] = useState([]);
  const [rates, setRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);

  // Add / edit panel
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [rateFilter, setRateFilter] = useState("All");

  async function loadData() {
    try {
      setLoading(true);
      setError("");
      const [u, r] = await Promise.all([api.get("/units"), api.get("/rates")]);
      setUnits(u.data);
      setRates(r.data);
    } catch (err) {
      console.error("Failed to load units:", err);
      setError("Unable to load units. Please check the server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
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

  function handleEdit(unit) {
    setEditingId(unit.id);
    setForm({
      unit_type: unitType(unit) || "PC",
      unit_number: unit.unit_number,
      specifications: unit.specifications || "",
      status: unit.status,
      rate_id: String(unit.rate_id)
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
        // Type and number are fixed after creation
        await api.put(`/units/${editingId}`, {
          specifications: form.specifications,
          status: form.status,
          rate_id: Number(form.rate_id)
        });
        setNotice({ tone: "success", text: "Unit updated successfully." });
      } else {
        const response = await api.post("/units", {
          unit_type: form.unit_type,
          specifications: form.specifications,
          status: form.status,
          rate_id: Number(form.rate_id)
        });
        setNotice({
          tone: "success",
          text: `Unit saved successfully: ${response.data.unit_number}`
        });
      }
      closeDrawer();
      await loadData();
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
      await api.delete(`/units/${deleteTarget.id}`);
      if (editingId === deleteTarget.id) closeDrawer();
      setNotice({
        tone: "success",
        text: `Unit ${deleteTarget.unit_number} deleted successfully.`
      });
      await loadData();
    } catch (err) {
      setNotice({
        tone: "error",
        text: err.response?.data?.message || "Failed to delete unit."
      });
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  }

  function clearFilters() {
    setSearch("");
    setTypeFilter("All");
    setStatusFilter("All");
    setRateFilter("All");
  }

  const filteredUnits = units.filter((unit) => {
    const text = `${unit.unit_number} ${unit.specifications || ""}`.toLowerCase();
    const matchesSearch = text.includes(search.trim().toLowerCase());
    const matchesType = typeFilter === "All" || unitType(unit) === typeFilter;
    const matchesStatus = statusFilter === "All" || unit.status === statusFilter;
    const matchesRate =
      rateFilter === "All" || String(unit.rate_id) === rateFilter;
    return matchesSearch && matchesType && matchesStatus && matchesRate;
  });

  const hasFilters =
    search !== "" ||
    typeFilter !== "All" ||
    statusFilter !== "All" ||
    rateFilter !== "All";

  const rateOption = (rate) => (
    <option key={rate.id} value={rate.id}>
      {rate.name} ({peso(rate.hourly_rate)}/hr)
    </option>
  );

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button variant="primary" icon="plus" onClick={openCreate}>
          Add unit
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

      <FilterBar className="sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1.5fr_auto]">
        <Field label="Search">
          <SearchInput
            label="Search unit or specifications"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Unit or specifications"
          />
        </Field>
        <Field label="Type">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="input"
          >
            <option value="All">All types</option>
            {TYPES.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input"
          >
            <option value="All">All statuses</option>
            <option>Available</option>
            <option>In Use</option>
            <option>Maintenance</option>
          </select>
        </Field>
        <Field label="Rate">
          <select
            value={rateFilter}
            onChange={(e) => setRateFilter(e.target.value)}
            className="input"
          >
            <option value="All">All rates</option>
            {rates.map(rateOption)}
          </select>
        </Field>
        <div className="flex items-end">
          <Button variant="quiet" onClick={clearFilters} disabled={!hasFilters}>
            Clear filters
          </Button>
        </div>
      </FilterBar>

      {loading ? (
        <Loading label="Loading units..." />
      ) : error ? (
        <ErrorState onRetry={loadData}>{error}</ErrorState>
      ) : units.length === 0 ? (
        <EmptyState
          icon="units"
          title="No units found"
          action={
            <Button variant="primary" icon="plus" onClick={openCreate}>
              Add your first unit
            </Button>
          }
        >
          Units are the PCs, consoles and arcade machines customers rent.
        </EmptyState>
      ) : (
        <>
          <ResultCount shown={filteredUnits.length} total={units.length} noun="units" />
          {filteredUnits.length === 0 ? (
            <EmptyState
              title="No units match"
              action={
                <Button onClick={clearFilters} icon="close">
                  Clear filters
                </Button>
              }
            >
              Try a different search or filter.
            </EmptyState>
          ) : (
            <TableWrap label="Units">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Unit</th>
                    <th scope="col">Type</th>
                    <th scope="col">Specifications</th>
                    <th scope="col">Rate</th>
                    <th scope="col">Status</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUnits.map((unit) => (
                    <tr key={unit.id}>
                      <td className="font-display text-base font-semibold">
                        {unit.unit_number}
                      </td>
                      <td>
                        <span className="inline-flex items-center gap-2 text-fg-soft">
                          <Icon
                            name={TYPE_ICON[unitType(unit)] || "units"}
                            className="h-4 w-4 text-fg-muted"
                          />
                          {unitType(unit) || "-"}
                        </span>
                      </td>
                      <td className="max-w-xs text-fg-soft">
                        {unit.specifications || "-"}
                      </td>
                      <td className="whitespace-nowrap">
                        {unit.rate_name}{" "}
                        <span className="tnum font-mono text-fg-muted">
                          {peso(unit.hourly_rate)}/hr
                        </span>
                      </td>
                      <td>
                        <StatusBadge status={unit.status} />
                      </td>
                      <td>
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            icon="edit"
                            onClick={() => handleEdit(unit)}
                            aria-label={`Edit ${unit.unit_number}`}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            icon="trash"
                            onClick={() => setDeleteTarget(unit)}
                            aria-label={`Delete ${unit.unit_number}`}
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

      <Drawer
        open={drawerOpen}
        onClose={closeDrawer}
        title={editingId !== null ? "Edit unit" : "Add unit"}
        description={
          editingId !== null
            ? "The type and number are fixed once a unit is created."
            : "The unit number is generated from its type, for example PC-05."
        }
      >
        <form onSubmit={handleSave} className="grid gap-5">
          {editingId !== null ? (
            <Field label="Unit number">
              <input value={form.unit_number} readOnly className="input font-mono" />
            </Field>
          ) : (
            <Field label="Type" required>
              <select
                name="unit_type"
                value={form.unit_type}
                onChange={handleChange}
                data-autofocus
                className="input"
              >
                {TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <Field
            label="Status"
            hint="Normally set for you when a session starts or ends."
          >
            <select
              name="status"
              value={form.status}
              onChange={handleChange}
              data-autofocus={editingId !== null ? true : undefined}
              className="input"
            >
              <option>Available</option>
              <option>In Use</option>
              <option>Maintenance</option>
            </select>
          </Field>

          <Field
            label="Rate"
            required
            hint={rates.length === 0 ? "Add a rate in the Rates tab first." : undefined}
          >
            <select
              name="rate_id"
              value={form.rate_id}
              onChange={handleChange}
              required
              className="input"
            >
              <option value="">Select rate</option>
              {rates.map(rateOption)}
            </select>
          </Field>

          <Field label="Specifications">
            <textarea
              name="specifications"
              value={form.specifications}
              onChange={handleChange}
              rows={3}
              placeholder="e.g. i5, 16GB RAM, RTX 3060, 144Hz"
              className="input resize-y"
            />
          </Field>

          {formError && <Notice tone="error">{formError}</Notice>}

          <div className="flex gap-2">
            <Button type="submit" variant="primary" loading={saving} className="flex-1">
              {saving ? "Saving..." : editingId !== null ? "Update unit" : "Save unit"}
            </Button>
            <Button onClick={closeDrawer}>Cancel</Button>
          </div>
        </form>
      </Drawer>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget ? `Delete ${deleteTarget.unit_number}?` : "Delete unit?"}
        confirmLabel="Delete unit"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      >
        <p>This removes the unit from the system. This cannot be undone.</p>
      </ConfirmDialog>
    </div>
  );
}

import { useEffect, useState } from "react";
import api from "../services/api";
import StatusBadge from "../components/StatusBadge";

const TYPES = ["PC", "Console", "Arcade"];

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
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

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

  async function handleSave(event) {
    event.preventDefault();
    try {
      setSaving(true);
      setMessage("");
      if (editingId !== null) {
        // Type and number are fixed after creation
        await api.put(`/units/${editingId}`, {
          specifications: form.specifications,
          status: form.status,
          rate_id: Number(form.rate_id)
        });
        setMessage("Unit updated successfully.");
      } else {
        const response = await api.post("/units", {
          unit_type: form.unit_type,
          specifications: form.specifications,
          status: form.status,
          rate_id: Number(form.rate_id)
        });
        setMessage(`Unit saved successfully: ${response.data.unit_number}`);
      }
      setEditingId(null);
      setForm(emptyForm);
      await loadData();
    } catch (err) {
      setMessage(err.response?.data?.message || "Unable to save changes.");
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(unit) {
    setEditingId(unit.id);
    setForm({
      unit_type: unit.unit_type,
      unit_number: unit.unit_number,
      specifications: unit.specifications || "",
      status: unit.status,
      rate_id: String(unit.rate_id)
    });
    setMessage("");
  }

  function handleCancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
  }

  async function handleDelete(unit) {
    if (!window.confirm(`Delete ${unit.unit_number}?`)) return;
    try {
      setMessage("");
      await api.delete(`/units/${unit.id}`);
      if (editingId === unit.id) handleCancelEdit();
      setMessage(`Unit ${unit.unit_number} deleted successfully.`);
      await loadData();
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to delete unit.");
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
    const matchesType = typeFilter === "All" || unit.unit_type === typeFilter;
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

  return (
    <div>
      <form
        onSubmit={handleSave}
        className="mb-8 grid gap-4 rounded-lg bg-white p-6 shadow md:grid-cols-2"
      >
        <h2 className="text-xl font-semibold md:col-span-2">
          {editingId !== null ? "Edit Unit" : "Add New Unit"}
        </h2>

        {editingId !== null ? (
          <input
            value={form.unit_number}
            readOnly
            aria-label="Unit number"
            className="rounded border p-3 opacity-70"
          />
        ) : (
          <select
            name="unit_type"
            value={form.unit_type}
            onChange={handleChange}
            className="rounded border p-3"
          >
            {TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        )}

        <select
          name="status"
          value={form.status}
          onChange={handleChange}
          className="rounded border p-3"
        >
          <option>Available</option>
          <option>In Use</option>
          <option>Maintenance</option>
        </select>
        <select
          name="rate_id"
          value={form.rate_id}
          onChange={handleChange}
          required
          className="rounded border p-3"
        >
          <option value="">Select rate</option>
          {rates.map((rate) => (
            <option key={rate.id} value={rate.id}>
              {rate.name} (₱{Number(rate.hourly_rate).toFixed(2)}/hr)
            </option>
          ))}
        </select>
        <input
          name="specifications"
          value={form.specifications}
          onChange={handleChange}
          placeholder="Specifications"
          className="rounded border p-3"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-blue-600 p-3 text-white disabled:opacity-50"
        >
          {saving ? "Saving..." : editingId !== null ? "Update Unit" : "Save Unit"}
        </button>
        {editingId !== null && (
          <button
            type="button"
            onClick={handleCancelEdit}
            className="rounded bg-gray-500 p-3 text-white"
          >
            Cancel
          </button>
        )}
        {message && <p className="md:col-span-2">{message}</p>}
      </form>

      {/* Filters */}
      <div className="mb-4 grid gap-3 rounded-lg bg-white p-4 shadow md:grid-cols-5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search unit or specifications"
          className="rounded border p-2"
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded border p-2"
        >
          <option value="All">All types</option>
          {TYPES.map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded border p-2"
        >
          <option value="All">All statuses</option>
          <option>Available</option>
          <option>In Use</option>
          <option>Maintenance</option>
        </select>
        <select
          value={rateFilter}
          onChange={(e) => setRateFilter(e.target.value)}
          className="rounded border p-2"
        >
          <option value="All">All rates</option>
          {rates.map((rate) => (
            <option key={rate.id} value={rate.id}>
              {rate.name} (₱{Number(rate.hourly_rate).toFixed(2)}/hr)
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={clearFilters}
          disabled={!hasFilters}
          className="rounded bg-gray-500 p-2 text-white disabled:opacity-50"
        >
          Clear filters
        </button>
      </div>

      {loading ? (
        <p>Loading units...</p>
      ) : error ? (
        <p className="text-red-600">{error}</p>
      ) : units.length === 0 ? (
        <p>No units found.</p>
      ) : (
        <>
          <p className="mb-2 text-sm text-gray-600">
            Showing {filteredUnits.length} of {units.length} units
          </p>
          {filteredUnits.length === 0 ? (
            <p>No units match the filters.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg bg-white shadow">
              <table className="w-full text-left">
                <thead className="bg-gray-200">
                  <tr>
                    <th className="p-3">Unit</th>
                    <th className="p-3">Specifications</th>
                    <th className="p-3">Rate</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUnits.map((unit) => (
                    <tr key={unit.id} className="border-t">
                      <td className="p-3">{unit.unit_number}</td>
                      <td className="p-3">{unit.specifications || "-"}</td>
                      <td className="p-3">
                        {unit.rate_name} (₱{Number(unit.hourly_rate).toFixed(2)}/hr)
                      </td>
                      <td className="p-3">
                        <StatusBadge status={unit.status} />
                      </td>
                      <td className="p-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(unit)}
                            className="rounded bg-amber-500 px-3 py-2 text-white"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(unit)}
                            className="rounded bg-red-600 px-3 py-2 text-white"
                          >
                            Delete
                          </button>
                        </div>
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
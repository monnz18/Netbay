import { useEffect, useState } from "react";
import api from "../services/api";

const emptyForm = { name: "", hourly_rate: "" };

export default function RatesPage() {
  const [rates, setRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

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

  async function handleSave(event) {
    event.preventDefault();
    try {
      setSaving(true);
      setMessage("");
      const rateData = {
        name: form.name,
        hourly_rate: Number(form.hourly_rate)
      };
      if (editingId !== null) {
        await api.put(`/rates/${editingId}`, rateData);
        setMessage("Rate updated successfully.");
      } else {
        await api.post("/rates", rateData);
        setMessage("Rate saved successfully.");
      }
      setEditingId(null);
      setForm(emptyForm);
      await loadRates();
    } catch (err) {
      setMessage(err.response?.data?.message || "Unable to save changes.");
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(rate) {
    setEditingId(rate.id);
    setForm({
      name: rate.name,
      hourly_rate: String(rate.hourly_rate)
    });
    setMessage("");
  }

  function handleCancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
  }

  return (
    <div>
      <form
        onSubmit={handleSave}
        className="mb-8 grid gap-4 rounded-lg bg-white p-6 shadow md:grid-cols-2"
      >
        <h2 className="text-xl font-semibold md:col-span-2">
          {editingId !== null ? "Edit Rate" : "Add New Rate"}
        </h2>
        <input
          name="name"
          value={form.name}
          onChange={handleChange}
          placeholder="Rate name (e.g. Regular, VIP)"
          required
          className="rounded border p-3"
        />
        <input
          name="hourly_rate"
          type="number"
          min="0"
          step="0.01"
          value={form.hourly_rate}
          onChange={handleChange}
          placeholder="Hourly rate"
          required
          className="rounded border p-3"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-blue-600 p-3 text-white disabled:opacity-50"
        >
          {saving
            ? "Saving..."
            : editingId !== null
            ? "Update Rate"
            : "Save Rate"}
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

      {loading ? (
        <p>Loading rates...</p>
      ) : error ? (
        <p className="text-red-600">{error}</p>
      ) : rates.length === 0 ? (
        <p>No rates found.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg bg-white shadow">
          <table className="w-full text-left">
            <thead className="bg-gray-200">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Hourly Rate</th>
                <th className="p-3">Effective From</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rates.map((rate) => (
                <tr key={rate.id} className="border-t">
                  <td className="p-3">{rate.name}</td>
                  <td className="p-3">₱{Number(rate.hourly_rate).toFixed(2)}</td>
                  <td className="p-3">
                    {new Date(rate.effective_from).toLocaleDateString()}
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => handleEdit(rate)}
                      className="rounded bg-amber-500 px-3 py-2 text-white"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
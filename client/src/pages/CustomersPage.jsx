import { useEffect, useState } from "react";
import api from "../services/api";

const emptyForm = {
  full_name: "",
  contact_number: "",
  email: "",
  password: ""
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // Password reset
  const [resetCustomer, setResetCustomer] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);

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

  async function handleSave(event) {
    event.preventDefault();
    try {
      setSaving(true);
      setMessage("");
      if (editingId !== null) {
        // Password is not part of editing
        const { full_name, contact_number, email } = form;
        await api.put(`/customers/${editingId}`, {
          full_name,
          contact_number,
          email
        });
        setMessage("Customer updated successfully.");
      } else {
        const response = await api.post("/customers", form);
        setMessage(
          `Customer saved successfully. Account number: ${response.data.account_number}`
        );
      }
      setEditingId(null);
      setForm(emptyForm);
      await loadCustomers();
    } catch (err) {
      setMessage(err.response?.data?.message || "Unable to save changes.");
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(customer) {
    setEditingId(customer.id);
    setForm({
      full_name: customer.full_name,
      contact_number: customer.contact_number || "",
      email: customer.email || "",
      password: ""
    });
    setMessage("");
  }

  function handleCancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
  }

  async function handleDelete(id) {
    if (!window.confirm("Are you sure you want to delete this customer?")) return;
    try {
      setMessage("");
      await api.delete(`/customers/${id}`);
      if (editingId === id) handleCancelEdit();
      if (resetCustomer?.id === id) closeReset();
      setMessage("Customer deleted successfully.");
      await loadCustomers();
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to delete customer.");
    }
  }

  function openReset(customer) {
    setResetCustomer(customer);
    setNewPassword("");
    setMessage("");
  }

  function closeReset() {
    setResetCustomer(null);
    setNewPassword("");
  }

  async function handleReset(event) {
    event.preventDefault();
    try {
      setResetting(true);
      setMessage("");
      await api.post(`/customers/${resetCustomer.id}/reset-password`, {
        new_password: newPassword
      });
      setMessage(`Password reset for ${resetCustomer.full_name}.`);
      closeReset();
      await loadCustomers();
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to reset password.");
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
      <form
        onSubmit={handleSave}
        className="mb-8 grid gap-4 rounded-lg bg-white p-6 shadow md:grid-cols-2"
      >
        <h2 className="text-xl font-semibold md:col-span-2">
          {editingId !== null ? "Edit Customer" : "Add New Customer"}
        </h2>
        <input
          name="full_name"
          value={form.full_name}
          onChange={handleChange}
          placeholder="Full name"
          required
          className="rounded border p-3"
        />
        <input
          name="contact_number"
          value={form.contact_number}
          onChange={handleChange}
          placeholder="Contact number"
          className="rounded border p-3"
        />
        <input
          name="email"
          type="email"
          value={form.email}
          onChange={handleChange}
          placeholder="Email"
          className={`rounded border p-3 ${
            editingId !== null ? "md:col-span-2" : ""
          }`}
        />
        {editingId === null && (
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            placeholder="Password (6 to 72 characters)"
            required
            minLength={6}
            maxLength={72}
            autoComplete="new-password"
            className="rounded border p-3"
          />
        )}
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-blue-600 p-3 text-white disabled:opacity-50"
        >
          {saving
            ? "Saving..."
            : editingId !== null
            ? "Update Customer"
            : "Save Customer"}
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

      {/* Reset password */}
      {resetCustomer && (
        <form
          onSubmit={handleReset}
          className="mb-8 grid gap-4 rounded-lg border-2 border-amber-400 bg-white p-6 shadow md:grid-cols-2"
        >
          <h2 className="text-xl font-semibold md:col-span-2">
            Reset Password: {resetCustomer.account_number} -{" "}
            {resetCustomer.full_name}
          </h2>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (6 to 72 characters)"
            required
            minLength={6}
            maxLength={72}
            autoComplete="new-password"
            className="rounded border p-3 md:col-span-2"
          />
          <button
            type="submit"
            disabled={resetting}
            className="rounded bg-amber-500 p-3 text-white disabled:opacity-50"
          >
            {resetting ? "Resetting..." : "Set New Password"}
          </button>
          <button
            type="button"
            onClick={closeReset}
            className="rounded bg-gray-500 p-3 text-white"
          >
            Cancel
          </button>
          <p className="text-sm text-gray-600 md:col-span-2">
            The current password cannot be viewed. Setting a new one replaces it.
          </p>
        </form>
      )}

      {/* Filters */}
      <div className="mb-4 grid gap-3 rounded-lg bg-white p-4 shadow md:grid-cols-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, account no., contact, or email"
          className="rounded border p-2 md:col-span-3"
        />
        <button
          type="button"
          onClick={() => setSearch("")}
          disabled={search === ""}
          className="rounded bg-gray-500 p-2 text-white disabled:opacity-50"
        >
          Clear filters
        </button>
      </div>

      {loading ? (
        <p>Loading customers...</p>
      ) : error ? (
        <p className="text-red-600">{error}</p>
      ) : customers.length === 0 ? (
        <p>No customers found.</p>
      ) : (
        <>
          <p className="mb-2 text-sm text-gray-600">
            Showing {filteredCustomers.length} of {customers.length} customers
          </p>
          {filteredCustomers.length === 0 ? (
            <p>No customers match the filters.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg bg-white shadow">
              <table className="w-full text-left">
                <thead className="bg-gray-200">
                  <tr>
                    <th className="p-3">Account No.</th>
                    <th className="p-3">Name</th>
                    <th className="p-3">Contact</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Password</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.map((customer) => (
                    <tr key={customer.id} className="border-t">
                      <td className="p-3">{customer.account_number || "-"}</td>
                      <td className="p-3">{customer.full_name}</td>
                      <td className="p-3">{customer.contact_number || "-"}</td>
                      <td className="p-3">{customer.email || "-"}</td>
                      <td className="p-3">
                        {Number(customer.has_password) === 1
                          ? "Set"
                          : "Not set"}
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(customer)}
                            className="rounded bg-amber-500 px-3 py-2 text-white"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => openReset(customer)}
                            className="rounded bg-indigo-600 px-3 py-2 text-white"
                          >
                            Reset Password
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(customer.id)}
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
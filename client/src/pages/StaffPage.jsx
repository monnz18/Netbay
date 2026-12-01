import { useState } from "react";
import api from "../services/api";

const emptyForm = { username: "", password: "", confirm: "" };

export default function StaffPage() {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setIsError(false);

    if (form.password !== form.confirm) {
      setIsError(true);
      setMessage("Passwords do not match.");
      return;
    }

    try {
      setSaving(true);
      const response = await api.post("/users/staff", {
        username: form.username,
        password: form.password
      });
      setMessage(`Staff account created: ${response.data.username}`);
      setForm(emptyForm);
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || "Failed to create staff account.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <form
        onSubmit={handleSubmit}
        className="grid gap-4 rounded-lg bg-white p-6 shadow"
      >
        <h2 className="text-xl font-semibold">Create Staff Account</h2>
        <p className="text-sm text-gray-600">
          Staff can use the dashboard, sessions, units, customers, and rates.   They cannot view reports or logs, or
          create accounts.
        </p>

        <input
          name="username"
          value={form.username}
          onChange={handleChange}
          placeholder="Username (3 to 30 characters)"
          required
          minLength={3}
          maxLength={30}
          autoComplete="off"
          className="rounded border p-3"
        />
        <input
          name="password"
          type="password"
          value={form.password}
          onChange={handleChange}
          placeholder="Password (8 to 72 characters)"
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          className="rounded border p-3"
        />
        <input
          name="confirm"
          type="password"
          value={form.confirm}
          onChange={handleChange}
          placeholder="Confirm password"
          required
          autoComplete="new-password"
          className="rounded border p-3"
        />

        <button
          type="submit"
          disabled={saving}
          className="rounded bg-blue-600 p-3 text-white disabled:opacity-50"
        >
          {saving ? "Creating..." : "Create Account"}
        </button>

        {message && (
          <p className={isError ? "text-red-600" : "text-green-700"}>{message}</p>
        )}
      </form>
    </div>
  );
}
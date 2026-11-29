import { useState } from "react";
import api from "../services/api";

export default function LoginPage({ onLogin }) {
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    try {
      setLoading(true);
      setError("");
      const response = await api.post("/auth/login", form);
      localStorage.setItem("netbay_token", response.data.token);
      onLogin();
    } catch (err) {
      setError(err.response?.data?.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100">
      <form onSubmit={handleSubmit} className="grid w-80 gap-4 rounded-lg bg-white p-6 shadow">
        <h1 className="text-2xl font-bold">NetBay Login</h1>
        <input
          placeholder="Username"
          value={form.username}
          onChange={(e) => setForm({ ...form, username: e.target.value })}
          required
          className="rounded border p-3"
        />
        <input
          type="password"
          placeholder="Password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
          className="rounded border p-3"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded bg-blue-600 p-3 text-white disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Log in"}
        </button>
        {error && <p className="text-red-600">{error}</p>}
      </form>
    </div>
  );
}
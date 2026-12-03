import { useState } from "react";
import api from "../services/api";
import Icon from "../components/Icon";
import Logo from "../components/Logo";
import { Button, Field, Notice, PasswordInput } from "../components/ui";

// Purely decorative preview of the dashboard tiles (hidden from assistive tech)
function PreviewTile({ name, status, detail, tone, icon }) {
  return (
    <div className={`tile tile-${tone} min-h-0 gap-2 p-3.5`}>
      <div className="flex items-center justify-between">
        <span className="tile-icon h-8 w-8">
          <Icon name={icon} className="h-4 w-4" />
        </span>
        <span className="text-xs font-medium text-fg-muted">{status}</span>
      </div>
      <div>
        <p className="font-display text-base font-semibold">{name}</p>
        <p className="tnum font-mono text-xs text-fg-muted">{detail}</p>
      </div>
    </div>
  );
}

export default function LoginPage({ onLogin }) {
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    try {
      setLoading(true);
      setError("");
      const response = await api.post("/auth/login", form);
      localStorage.setItem("netbay_token", response.data.token);
      onLogin();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not sign in. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      {/* Brand side (wide screens) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-line p-12 lg:flex xl:p-16">
        <div className="grid-art pointer-events-none absolute inset-0" aria-hidden="true" />

        <div className="relative flex items-center gap-3">
          <Logo className="h-11 w-11" />
          <span className="font-display text-2xl font-semibold">NetBay</span>
        </div>

        <div className="relative max-w-xl">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-soft/40 bg-brand/15 px-3 py-1 text-sm font-medium text-brand-soft">
            <span className="dot pulse-dot" aria-hidden="true" />
            Shop floor console
          </p>
          <p className="font-display text-5xl font-bold leading-[1.08] xl:text-6xl">
            Every unit. Every session. One screen.
          </p>
          <p className="mt-5 max-w-md text-lg text-fg-soft">
            Start sessions, watch the clock and bill customers for your PCs,
            consoles and arcade machines.
          </p>

          <div
            aria-hidden="true"
            className="pointer-events-none mt-10 grid max-w-lg select-none grid-cols-3 gap-3"
          >
            <PreviewTile name="PC-01" status="Available" detail="Regular" tone="ok" icon="units" />
            <PreviewTile name="PC-02" status="In use" detail="00:42:10" tone="use" icon="units" />
            <PreviewTile name="PC-03" status="In use" detail="01:05:37" tone="use" icon="units" />
            <PreviewTile name="CON-01" status="Available" detail="VIP" tone="ok" icon="gamepad" />
            <PreviewTile name="PC-04" status="Repair" detail="Offline" tone="warn" icon="wrench" />
            <PreviewTile name="ARC-01" status="In use" detail="00:12:48" tone="use" icon="bolt" />
          </div>
        </div>

        <p className="relative text-sm text-fg-muted">
          Rental management for internet cafes and gaming lounges.
        </p>
      </aside>

      {/* Sign-in side */}
      <main className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <Logo className="h-10 w-10" />
            <span className="font-display text-2xl font-semibold">NetBay</span>
          </div>

          <h1 className="text-3xl font-bold">Welcome back</h1>
          <p className="mt-1.5 text-fg-muted">Sign in to the staff console.</p>

          <form onSubmit={handleSubmit} className="mt-8 grid gap-5">
            <Field label="Username" required>
              <input
                name="username"
                value={form.username}
                onChange={handleChange}
                required
                autoFocus
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                className="input"
              />
            </Field>

            <Field label="Password" required>
              <PasswordInput
                name="password"
                value={form.password}
                onChange={handleChange}
                required
                autoComplete="current-password"
              />
            </Field>

            {error && <Notice tone="error">{error}</Notice>}

            <Button type="submit" variant="primary" size="lg" block loading={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </Button>
          </form>

          <p className="mt-10 border-t border-line pt-6 text-sm text-fg-muted">
            Are you a customer?{" "}
            <a
              href="#customer"
              className="font-medium text-brand-soft underline-offset-4 hover:underline"
            >
              Open the customer portal
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}

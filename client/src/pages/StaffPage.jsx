import { useRef, useState } from "react";
import api from "../services/api";
import Icon from "../components/Icon";
import { Button, Field, Notice, PasswordInput } from "../components/ui";

const emptyForm = { username: "", password: "", confirm: "" };

export default function StaffPage() {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [confirmError, setConfirmError] = useState("");
  const confirmRef = useRef(null);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    // Clear the mismatch message as soon as the user edits either password
    if (name === "password" || name === "confirm") setConfirmError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setNotice(null);
    setConfirmError("");

    if (form.password !== form.confirm) {
      setConfirmError("Passwords do not match.");
      confirmRef.current?.focus();
      return;
    }

    try {
      setSaving(true);
      const response = await api.post("/users/staff", {
        username: form.username,
        password: form.password
      });
      setNotice({
        tone: "success",
        text: `Staff account created: ${response.data.username}`
      });
      setForm(emptyForm);
    } catch (err) {
      setNotice({
        tone: "error",
        text: err.response?.data?.message || "Failed to create staff account."
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid max-w-4xl gap-6 lg:grid-cols-[1fr_17rem]">
      <form onSubmit={handleSubmit} className="card grid gap-5 p-6">
        <Field label="Username" required hint="3 to 30 characters.">
          <input
            name="username"
            value={form.username}
            onChange={handleChange}
            required
            minLength={3}
            maxLength={30}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="input"
          />
        </Field>
        <Field label="Password" required hint="8 to 72 characters.">
          <PasswordInput
            name="password"
            value={form.password}
            onChange={handleChange}
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
          />
        </Field>
        <Field label="Confirm password" required error={confirmError}>
          <PasswordInput
            ref={confirmRef}
            name="confirm"
            value={form.confirm}
            onChange={handleChange}
            required
            autoComplete="new-password"
          />
        </Field>

        {notice && (
          <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>
            {notice.text}
          </Notice>
        )}

        <Button type="submit" variant="primary" size="lg" icon="staff" loading={saving}>
          {saving ? "Creating..." : "Create account"}
        </Button>
      </form>

      {/* What a staff account can do */}
      <aside className="card h-fit p-5" aria-label="Staff permissions">
        <h2 className="mb-3 text-lg font-semibold">Staff access</h2>
        <p className="mb-2 text-sm font-medium text-fg-soft">Can use</p>
        <ul className="mb-4 grid gap-1.5 text-sm text-fg-soft">
          {["Dashboard", "Sessions", "Units", "Customers", "Rates"].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <Icon name="check" className="h-4 w-4 text-ok" />
              {item}
            </li>
          ))}
        </ul>
        <p className="mb-2 text-sm font-medium text-fg-soft">Cannot use</p>
        <ul className="grid gap-1.5 text-sm text-fg-soft">
          {["Reports", "Logs", "Creating accounts"].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <Icon name="lock" className="h-4 w-4 text-fg-muted" />
              {item}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

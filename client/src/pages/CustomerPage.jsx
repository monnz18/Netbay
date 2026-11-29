import { useEffect, useRef, useState } from "react";
import { customerApi } from "../services/api";

const TOKEN_KEY = "netbay_customer_token";

const games = [
  { name: "Space Raiders", genre: "Shooter", color: "bg-indigo-700" },
  { name: "Pixel Racers", genre: "Racing", color: "bg-rose-700" },
  { name: "Dungeon Quest", genre: "Adventure", color: "bg-emerald-700" },
  { name: "Block Builder", genre: "Sandbox", color: "bg-amber-600" },
  { name: "Sky Pilots", genre: "Simulation", color: "bg-sky-700" },
  { name: "Word Wizard", genre: "Puzzle", color: "bg-fuchsia-700" },
  { name: "Tower Defense X", genre: "Strategy", color: "bg-teal-700" },
  { name: "Cyber Arena", genre: "Battle", color: "bg-orange-700" }
];

const peso = (value) => `₱${Number(value).toFixed(2)}`;

function formatElapsed(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

function Shell({ children }) {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">{children}</div>
  );
}

export default function CustomerPage() {
  const [loggedIn, setLoggedIn] = useState(!!localStorage.getItem(TOKEN_KEY));
  const [form, setForm] = useState({ account_number: "", password: "" });
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [session, setSession] = useState(null);
  const [baseSeconds, setBaseSeconds] = useState(0);
  const [loadedAt, setLoadedAt] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  const [loadingSession, setLoadingSession] = useState(true);

  const [notice, setNotice] = useState("");
  const [ending, setEnding] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const endingRef = useRef(false);

  async function loadSession() {
    try {
      const response = await customerApi.get("/customer/session");
      if (endingRef.current) return;

      const data = response.data.session;
      if (!data) {
        // Staff ended the session at the counter
        localStorage.removeItem(TOKEN_KEY);
        setSession(null);
        setLoggedIn(false);
        setReceipt({ byStaff: true });
        return;
      }

      setSession(data);
      setBaseSeconds(Number(data.seconds));
      setLoadedAt(Date.now());
    } catch (err) {
      console.error("Failed to load session:", err);
    } finally {
      setLoadingSession(false);
    }
  }

  // Load the session, then check again every 15 seconds
  useEffect(() => {
    if (!loggedIn) return undefined;
    setLoadingSession(true);
    loadSession();
    const poll = setInterval(loadSession, 15000);
    return () => clearInterval(poll);
  }, [loggedIn]);

  // Tick every second for the live timer
  useEffect(() => {
    if (!loggedIn) return undefined;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [loggedIn]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleLogin(event) {
    event.preventDefault();
    try {
      setLoggingIn(true);
      setLoginError("");
      const response = await customerApi.post("/auth/customer-login", form);
      localStorage.setItem(TOKEN_KEY, response.data.token);
      setForm({ account_number: "", password: "" });
      setNotice("");
      setLoggedIn(true);
    } catch (err) {
      setLoginError(err.response?.data?.message || "Login failed.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    if (
      !window.confirm(
        "Log out? This ends your session and your time will be billed."
      )
    ) {
      return;
    }
    try {
      endingRef.current = true;
      setEnding(true);
      const response = await customerApi.post("/customer/logout");
      localStorage.removeItem(TOKEN_KEY);
      setReceipt({
        unit: response.data.unit_number,
        minutes: response.data.duration_minutes,
        amount: response.data.amount
      });
      setSession(null);
      setLoggedIn(false);
    } catch (err) {
      if (err.response?.status === 404) {
        // The session was already ended by staff
        localStorage.removeItem(TOKEN_KEY);
        setReceipt({ byStaff: true });
        setSession(null);
        setLoggedIn(false);
      } else {
        setNotice(
          err.response?.data?.message || "Failed to log out. Please ask staff."
        );
      }
    } finally {
      endingRef.current = false;
      setEnding(false);
    }
  }

  // Same rounding as the server
  const seconds = session
    ? Math.max(0, Math.floor(baseSeconds + (now - loadedAt) / 1000))
    : 0;
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  const cost = session
    ? Math.round((minutes / 60) * Number(session.hourly_rate) * 100) / 100
    : 0;

  // Receipt screen
  if (receipt) {
    return (
      <Shell>
        <div className="flex min-h-screen items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-center">
            <h1 className="mb-4 text-2xl font-bold">Session Ended</h1>
            {receipt.byStaff ? (
              <p className="mb-6 text-zinc-400">
                Your session was ended by staff. Please see the counter for
                your total.
              </p>
            ) : (
              <div className="mb-6 grid gap-1">
                <p className="text-zinc-400">Unit {receipt.unit}</p>
                <p className="text-zinc-400">{receipt.minutes} minute(s)</p>
                <p className="mt-2 text-3xl font-semibold text-green-500">
                  {peso(receipt.amount)}
                </p>
                <p className="mt-2 text-sm text-zinc-400">
                  Please pay at the counter.
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="w-full rounded-lg bg-blue-600 p-3 text-white hover:bg-blue-700"
            >
              Done
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  // Login screen
  if (!loggedIn) {
    return (
      <Shell>
        <div className="flex min-h-screen items-center justify-center p-4">
          <form
            onSubmit={handleLogin}
            className="grid w-full max-w-sm gap-4 rounded-xl border border-zinc-800 bg-zinc-900 p-6"
          >
            <div>
              <h1 className="text-2xl font-bold">NetBay Arcade</h1>
              <p className="text-sm text-zinc-400">
                Log in with your account number
              </p>
            </div>
            <input
              name="account_number"
              value={form.account_number}
              onChange={handleChange}
              placeholder="Account number (e.g. C-0001)"
              required
              autoComplete="off"
              className="rounded border p-3"
            />
            <input
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Password"
              required
              autoComplete="current-password"
              className="rounded border p-3"
            />
            <button
              type="submit"
              disabled={loggingIn}
              className="rounded bg-blue-600 p-3 text-white disabled:opacity-50"
            >
              {loggingIn ? "Logging in..." : "Log in"}
            </button>
            {loginError && <p className="text-red-400">{loginError}</p>}
            <a href="#" className="text-center text-sm text-blue-400">
              Staff login
            </a>
          </form>
        </div>
      </Shell>
    );
  }

  // Games page
  return (
    <Shell>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 bg-zinc-900 p-4 md:px-8">
        <div>
          <h1 className="text-2xl font-bold">NetBay Arcade</h1>
          <p className="text-sm text-zinc-400">
            {session ? `Welcome, ${session.full_name}` : "Loading..."}
          </p>
        </div>

        <div className="flex items-center gap-4 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3">
          <div>
            <p className="text-xs text-zinc-400">
              {session ? `Unit ${session.unit_number}` : "Unit"}
            </p>
            <p className="text-2xl font-semibold tabular-nums">
              {formatElapsed(seconds)}
            </p>
            <p className="text-xs text-green-500">
              {peso(cost)} so far
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={ending || !session}
            className="rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700 disabled:opacity-50"
          >
            {ending ? "Logging out..." : "Log out"}
          </button>
        </div>
      </header>

      <main className="p-4 md:p-8">
        {loadingSession && !session && <p>Loading your session...</p>}

        {notice && (
          <p className="mb-4 rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-sm">
            {notice}
          </p>
        )}

        <h2 className="mb-4 text-xl font-semibold">All Games</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {games.map((game) => (
            <button
              key={game.name}
              type="button"
              onClick={() =>
                setNotice(`${game.name} is a demo tile. No games are installed.`)
              }
              className={`flex min-h-[9rem] flex-col justify-end rounded-xl p-4 text-left text-white transition hover:scale-[1.02] ${game.color}`}
            >
              <span className="text-lg font-semibold">{game.name}</span>
              <span className="text-xs opacity-80">{game.genre}</span>
            </button>
          ))}
        </div>

        <p className="mt-8 text-center text-xs text-zinc-500">
          Demo page: the games above are placeholders.
        </p>
      </main>
    </Shell>
  );
}
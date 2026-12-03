import { useEffect, useRef, useState } from "react";
import { customerApi } from "../services/api";
import Icon from "../components/Icon";
import Logo from "../components/Logo";
import { ConfirmDialog } from "../components/Dialogs";
import { Button, Field, Loading, Notice, PasswordInput } from "../components/ui";
import { formatElapsed, formatMinutes, LOW_MINUTES, minutesLeft, peso } from "../lib/format";

const POS_KEY = "netbay_timer_pos";
const MARGIN = 8;

const TOKEN_KEY = "netbay_customer_token";

// Demo tiles. Every gradient keeps white text above 4.5:1 contrast.
const games = [
  { name: "Space Raiders", genre: "Shooter", look: "from-indigo-700 to-indigo-950" },
  { name: "Pixel Racers", genre: "Racing", look: "from-rose-700 to-rose-950" },
  { name: "Dungeon Quest", genre: "Adventure", look: "from-emerald-700 to-emerald-950" },
  { name: "Block Builder", genre: "Sandbox", look: "from-amber-700 to-amber-950" },
  { name: "Sky Pilots", genre: "Simulation", look: "from-sky-700 to-sky-950" },
  { name: "Word Wizard", genre: "Puzzle", look: "from-fuchsia-700 to-fuchsia-950" },
  { name: "Tower Defense X", genre: "Strategy", look: "from-teal-700 to-teal-950" },
  { name: "Cyber Arena", genre: "Battle", look: "from-orange-700 to-orange-950" }
];

function Shell({ children }) {
  return (
    <div className="relative min-h-dvh">
      {/* Arcade glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[28rem]"
        style={{
          background:
            "radial-gradient(60% 100% at 50% 0%, rgba(124,58,237,0.35), transparent 70%)"
        }}
      />
      {children}
    </div>
  );
}

// Small, semi-transparent timer that can be dragged anywhere on screen.
// Drag it with a mouse or finger, or focus the grip and use the arrow keys.
function FloatingTimer({ session, seconds, cost }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const [pos, setPos] = useState(null);

  function clamp(x, y) {
    const el = ref.current;
    const w = el ? el.offsetWidth : 200;
    const h = el ? el.offsetHeight : 110;
    return {
      x: Math.min(Math.max(MARGIN, x), window.innerWidth - w - MARGIN),
      y: Math.min(Math.max(MARGIN, y), window.innerHeight - h - MARGIN)
    };
  }

  // Start where it was last left, otherwise bottom-right
  useEffect(() => {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(POS_KEY));
    } catch {
      saved = null;
    }
    const w = ref.current?.offsetWidth ?? 220;
    const h = ref.current?.offsetHeight ?? 110;
    const start = saved && typeof saved.x === "number"
      ? saved
      : { x: window.innerWidth - w - 24, y: window.innerHeight - h - 24 };
    setPos(clamp(start.x, start.y));

    const onResize = () => setPos((p) => (p ? clamp(p.x, p.y) : p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  function save(next) {
    try {
      localStorage.setItem(POS_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable: the position just will not be remembered */
    }
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    drag.current = {
      dx: event.clientX - (pos?.x ?? 0),
      dy: event.clientY - (pos?.y ?? 0)
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    if (!drag.current) return;
    setPos(clamp(event.clientX - drag.current.dx, event.clientY - drag.current.dy));
  }

  function onPointerUp() {
    if (!drag.current) return;
    drag.current = null;
    if (pos) save(pos);
  }

  function onKeyDown(event) {
    const step = event.shiftKey ? 48 : 16;
    const moves = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step]
    };
    const move = moves[event.key];
    if (!move || !pos) return;
    event.preventDefault();
    const next = clamp(pos.x + move[0], pos.y + move[1]);
    setPos(next);
    save(next);
  }

  return (
    <section
      ref={ref}
      aria-label="Session timer"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{
        left: pos?.x ?? 0,
        top: pos?.y ?? 0,
        visibility: pos ? "visible" : "hidden"
      }}
      className="fixed z-30 w-52 cursor-grab touch-none select-none rounded-2xl border border-white/15 bg-panel/70 p-3 shadow-xl shadow-black/40 backdrop-blur-md active:cursor-grabbing"
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="pill pill-use">
          <span className="dot pulse-dot" aria-hidden="true" />
          {session ? `Unit ${session.unit_number}` : "In session"}
        </span>
        <button
          type="button"
          onKeyDown={onKeyDown}
          aria-label="Move timer. Use the arrow keys, hold Shift to move faster."
          className="icon-btn h-7 w-7"
        >
          <Icon name="chevron" className="h-4 w-4" />
        </button>
      </div>
      <p className="tnum font-mono text-3xl font-semibold leading-tight">
        {formatElapsed(seconds)}
      </p>
      <p className="tnum flex items-baseline justify-between font-mono text-sm">
        <span className="text-lg font-semibold text-ok">{peso(cost)}</span>
        {session && (
          <span className="text-fg-muted">{peso(session.hourly_rate)}/hr</span>
        )}
      </p>
      {session && Number(session.balance) > 0 && (() => {
        const left = minutesLeft(session.balance, cost, session.hourly_rate);
        const low = left !== null && left <= LOW_MINUTES;
        return (
          <p
            className={`mt-1.5 border-t border-white/10 pt-1.5 text-xs ${
              low ? "font-semibold text-warn" : "text-fg-soft"
            }`}
          >
            {left === 0
              ? "Balance used up"
              : `${low ? "Low: " : ""}${formatMinutes(left)} left on balance`}
          </p>
        );
      })()}
    </section>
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
  const [confirmOpen, setConfirmOpen] = useState(false);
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
    try {
      endingRef.current = true;
      setEnding(true);
      const response = await customerApi.post("/customer/logout");
      localStorage.removeItem(TOKEN_KEY);
      setReceipt({
        unit: response.data.unit_number,
        minutes: response.data.duration_minutes,
        amount: response.data.amount,
        paidFromBalance: Number(response.data.paid_from_balance || 0),
        cashDue: Number(response.data.cash_due ?? response.data.amount),
        balanceAfter: Number(response.data.balance_after || 0)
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
      setConfirmOpen(false);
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
        <main className="flex min-h-dvh items-center justify-center p-4">
          <div className="card w-full max-w-sm p-8 text-center">
            <span className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full bg-ok/15 text-ok">
              <Icon name="check" className="h-7 w-7" />
            </span>
            <h1 className="text-2xl font-bold">Session ended</h1>

            {receipt.byStaff ? (
              <p className="mb-8 mt-3 text-fg-muted">
                Your session was ended by staff. Please see the counter for
                your total.
              </p>
            ) : (
              <div className="mb-8 mt-4 grid gap-1">
                <p className="text-fg-muted">Unit {receipt.unit}</p>
                <p className="text-fg-muted">
                  {receipt.minutes} minute{receipt.minutes === 1 ? "" : "s"}
                </p>
                <p className="tnum mt-3 font-mono text-4xl font-semibold text-ok">
                  {peso(receipt.amount)}
                </p>
                {receipt.paidFromBalance > 0 ? (
                  <div className="mt-3 grid gap-1 text-sm text-fg-soft">
                    <p>
                      Paid from balance:{" "}
                      <span className="tnum font-mono">{peso(receipt.paidFromBalance)}</span>
                    </p>
                    <p>
                      {receipt.cashDue > 0 ? (
                        <>
                          Please pay at the counter:{" "}
                          <span className="tnum font-mono font-semibold text-fg">
                            {peso(receipt.cashDue)}
                          </span>
                        </>
                      ) : (
                        "Nothing more to pay."
                      )}
                    </p>
                    <p>
                      Balance left:{" "}
                      <span className="tnum font-mono">{peso(receipt.balanceAfter)}</span>
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-fg-soft">Please pay at the counter.</p>
                )}
              </div>
            )}

            <Button
              variant="primary"
              size="lg"
              block
              onClick={() => setReceipt(null)}
              autoFocus
            >
              Done
            </Button>
          </div>
        </main>
      </Shell>
    );
  }

  // Login screen
  if (!loggedIn) {
    return (
      <Shell>
        <main className="flex min-h-dvh items-center justify-center p-4">
          <div className="card w-full max-w-md p-6 sm:p-8">
            <div className="mb-8 flex items-center gap-3">
              <Logo className="h-12 w-12" />
              <div>
                <h1 className="font-display text-2xl font-bold leading-tight">
                  NetBay Arcade
                </h1>
                <p className="text-sm text-fg-muted">
                  Log in with your account number
                </p>
              </div>
            </div>

            <form onSubmit={handleLogin} className="grid gap-5">
              <Field
                label="Account number"
                hint="It looks like C-0001. Ask staff if you do not have one."
                required
              >
                <input
                  name="account_number"
                  value={form.account_number}
                  onChange={handleChange}
                  required
                  autoFocus
                  autoComplete="username"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="input font-mono"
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

              {loginError && <Notice tone="error">{loginError}</Notice>}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                block
                loading={loggingIn}
              >
                {loggingIn ? "Logging in..." : "Log in"}
              </Button>
            </form>

            <p className="mt-8 border-t border-line pt-5 text-center text-sm">
              <a
                href="#"
                className="font-medium text-brand-soft underline-offset-4 hover:underline"
              >
                Staff login
              </a>
            </p>
          </div>
        </main>
      </Shell>
    );
  }

  // Games page
  return (
    <Shell>
      <header className="border-b border-line bg-panel/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <Logo className="h-10 w-10" />
            <div>
              <p className="font-display text-xl font-bold leading-tight">
                NetBay Arcade
              </p>
              <p className="text-sm text-fg-muted">
                {session ? `Welcome, ${session.full_name}` : "Loading..."}
              </p>
            </div>
          </div>
          <Button
            variant="danger"
            icon="logout"
            onClick={() => setConfirmOpen(true)}
            disabled={ending || !session}
          >
            Log out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
        <h1 className="sr-only">Your session</h1>

        {loadingSession && !session && <Loading label="Loading your session..." />}

        {notice && (
          <Notice tone="info" className="mb-6" onDismiss={() => setNotice("")}>
            {notice}
          </Notice>
        )}

        <h2 className="mb-4 text-xl font-semibold">All games</h2>
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {games.map((game) => (
            <li key={game.name}>
              <button
                type="button"
                onClick={() =>
                  setNotice(`${game.name} is a demo tile. No games are installed.`)
                }
                className={`group relative flex min-h-36 w-full flex-col justify-end overflow-hidden rounded-2xl border border-white/10 bg-linear-to-br p-4 text-left text-white transition duration-200 hover:-translate-y-0.5 hover:border-white/30 ${game.look}`}
              >
                <Icon
                  name="gamepad"
                  className="absolute -right-3 -top-3 h-24 w-24 opacity-15 transition-transform duration-300 group-hover:scale-110"
                />
                <span className="font-display text-lg font-semibold leading-tight">
                  {game.name}
                </span>
                <span className="text-sm text-white/85">{game.genre}</span>
              </button>
            </li>
          ))}
        </ul>

        <p className="mt-10 text-center text-sm text-fg-muted">
          Demo page: the games above are placeholders.
        </p>
      </main>

      {session && <FloatingTimer session={session} seconds={seconds} cost={cost} />}

      <ConfirmDialog
        open={confirmOpen}
        title="Log out and end your session?"
        confirmLabel="End session and log out"
        busy={ending}
        onConfirm={handleLogout}
        onCancel={() => setConfirmOpen(false)}
      >
        <p>
          This ends your session and your time will be billed. So far that is{" "}
          <strong className="tnum font-mono text-ok">{peso(cost)}</strong> for{" "}
          {formatElapsed(seconds)}.
        </p>
      </ConfirmDialog>
    </Shell>
  );
}

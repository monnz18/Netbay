import { useEffect, useRef, useState } from "react";
import LoginPage from "./pages/LoginPage";
import CustomerPage from "./pages/CustomerPage";
import DashboardPage from "./pages/DashboardPage";
import UnitsPage from "./pages/UnitsPage";
import CustomersPage from "./pages/CustomersPage";
import UnpaidPage from "./pages/UnpaidPage";
import RatesPage from "./pages/RatesPage";
import SessionsPage from "./pages/SessionsPage";
import ReportsPage from "./pages/ReportsPage";
import LogsPage from "./pages/LogsPage";
import StaffPage from "./pages/StaffPage";
import Icon from "./components/Icon";
import Logo from "./components/Logo";

// Navigation, grouped. adminOnly tabs are hidden from staff (the server also
// enforces this, the UI only hides them).
const tabs = [
  {
    key: "dashboard",
    label: "Dashboard",
    group: "Floor",
    description: "Live view of every unit on the floor.",
    component: DashboardPage
  },
  {
    key: "sessions",
    label: "Sessions",
    group: "Floor",
    description: "Every session, with time used and the amount billed.",
    component: SessionsPage
  },
  {
    key: "units",
    label: "Units",
    group: "Floor",
    description: "Add and maintain the PCs, consoles and arcade machines.",
    component: UnitsPage
  },
  {
    key: "customers",
    label: "Customers",
    group: "Manage",
    description: "Customer accounts and passwords.",
    component: CustomersPage
  },
  {
    key: "unpaid",
    label: "Unpaid",
    group: "Manage",
    description: "Sessions where the customer still owes money.",
    component: UnpaidPage
  },
  {
    key: "rates",
    label: "Rates",
    group: "Manage",
    description: "Hourly prices that units are billed at.",
    component: RatesPage
  },
  {
    key: "reports",
    label: "Reports",
    group: "Admin",
    description: "Income and unit usage over time.",
    component: ReportsPage,
    adminOnly: true
  },
  {
    key: "logs",
    label: "Logs",
    group: "Admin",
    description: "Audit trail of everything done in the system.",
    component: LogsPage,
    adminOnly: true
  },
  {
    key: "staff",
    label: "Staff",
    title: "Create Staff Account",
    group: "Admin",
    description: "Give a team member access to the counter tools.",
    component: StaffPage,
    adminOnly: true
  }
];

// Reads the user from the saved login token (display only, the server enforces access)
function getUser() {
  try {
    const token = localStorage.getItem("netbay_token");
    if (!token) return { role: null, username: null };
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const data = JSON.parse(atob(payload));
    return { role: data.role || null, username: data.username || null };
  } catch {
    return { role: null, username: null };
  }
}

function App() {
  const [loggedIn, setLoggedIn] = useState(
    !!localStorage.getItem("netbay_token")
  );
  const [active, setActive] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [hash, setHash] = useState(window.location.hash);

  const mainRef = useRef(null);
  const headingRef = useRef(null);
  const menuButtonRef = useRef(null);
  const closeButtonRef = useRef(null);
  const previousActive = useRef(active);

  const { role, username } = getUser();
  const isAdmin = role === "admin";
  const displayName = username || (isAdmin ? "admin" : "user");

  const visibleTabs = tabs.filter((tab) => !tab.adminOnly || isAdmin);
  const currentTab =
    visibleTabs.find((tab) => tab.key === active) || visibleTabs[0];
  const pageTitle = currentTab.title || currentTab.label;
  const ActivePage = currentTab.component;
  const groups = [...new Set(visibleTabs.map((tab) => tab.group))];

  // Switch between the staff app and the customer page when the URL hash changes
  useEffect(() => {
    function handleHash() {
      setHash(window.location.hash);
    }
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);

  // Browser tab title follows the current page
  useEffect(() => {
    if (hash === "#customer") document.title = "Arcade | NetBay";
    else if (!loggedIn) document.title = "Sign in | NetBay";
    else document.title = `${pageTitle} | NetBay`;
  }, [hash, loggedIn, pageTitle]);

  // After switching pages, move focus to the new page heading so keyboard and
  // screen reader users land at the top of the new content
  useEffect(() => {
    if (previousActive.current !== active) {
      previousActive.current = active;
      headingRef.current?.focus();
    }
  }, [active]);

  // Escape closes the mobile menu and returns focus to its button
  useEffect(() => {
    if (!sidebarOpen) return undefined;
    closeButtonRef.current?.focus();
    function handleKey(event) {
      if (event.key === "Escape") {
        setSidebarOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [sidebarOpen]);

  function goTo(key) {
    setActive(key);
    setSidebarOpen(false);
  }

  function closeSidebar() {
    setSidebarOpen(false);
    menuButtonRef.current?.focus();
  }

  function handleLogout() {
    localStorage.removeItem("netbay_token");
    setSidebarOpen(false);
    setActive("dashboard");
    setLoggedIn(false);
  }

  // Customer page (no sidebar), reached at /#customer
  if (hash === "#customer") {
    return <CustomerPage />;
  }

  if (!loggedIn) {
    return <LoginPage onLogin={() => setLoggedIn(true)} />;
  }

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="skip-link"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
        }}
      >
        Skip to main content
      </a>

      {/* Top bar (small screens only) */}
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-panel/90 px-3 py-2 backdrop-blur lg:hidden">
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open menu"
          aria-expanded={sidebarOpen}
          aria-controls="sidebar"
          className="icon-btn"
        >
          <Icon name="menu" />
        </button>
        <Logo className="h-8 w-8" />
        <span className="font-display text-lg font-semibold">NetBay</span>
      </header>

      {/* Dark overlay behind the sidebar on small screens */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 lg:hidden"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        id="sidebar"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-line bg-panel transition-[transform,visibility] duration-200 ease-out lg:visible lg:w-64 lg:translate-x-0 ${
          sidebarOpen ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="flex items-center justify-between px-4 pb-3 pt-5">
          <div className="flex items-center gap-3">
            <Logo />
            <div>
              <p className="font-display text-xl font-semibold leading-tight">
                NetBay
              </p>
              <p className="text-xs leading-tight text-fg-muted">
                Rental management
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeSidebar}
            aria-label="Close menu"
            className="icon-btn lg:hidden"
          >
            <Icon name="close" />
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
          {groups.map((group) => (
            <div key={group} className="mt-4">
              <p className="px-3 pb-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-fg-muted">
                {group}
              </p>
              <ul className="space-y-0.5">
                {visibleTabs
                  .filter((tab) => tab.group === group)
                  .map((tab) => {
                    const isActive = currentTab.key === tab.key;
                    return (
                      <li key={tab.key}>
                        <button
                          type="button"
                          onClick={() => goTo(tab.key)}
                          aria-current={isActive ? "page" : undefined}
                          className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[0.9375rem] font-medium transition-colors ${
                            isActive
                              ? "bg-brand/20 text-white shadow-[inset_3px_0_0_var(--color-brand-soft)]"
                              : "text-fg-soft hover:bg-white/5 hover:text-fg"
                          }`}
                        >
                          <Icon
                            name={tab.key}
                            className={`h-5 w-5 ${
                              isActive ? "text-brand-soft" : "text-fg-muted"
                            }`}
                          />
                          {tab.label}
                        </button>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Account (kept apart from navigation, log out last) */}
        <div className="border-t border-line p-3">
          <a
            href="#customer"
            target="_blank"
            rel="noopener"
            className="mb-2 flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-[0.9375rem] font-medium text-fg-soft transition-colors hover:bg-white/5 hover:text-fg"
          >
            <Icon name="external" className="h-5 w-5 text-fg-muted" />
            Customer portal
          </a>

          <div className="flex items-center gap-3 rounded-lg bg-raised p-3">
            <span
              aria-hidden="true"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-linear-to-br from-brand-soft to-brand-strong font-display font-bold text-white"
            >
              {displayName.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.9375rem] font-medium">
                {displayName}
              </span>
              <span className="flex items-center gap-1 text-xs capitalize text-fg-muted">
                {isAdmin && <Icon name="shield" className="h-3.5 w-3.5" />}
                {role || "user"}
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="btn btn-quiet btn-block mt-2 justify-start text-[#fda4af] hover:bg-bad/10"
          >
            <Icon name="logout" className="h-4 w-4" />
            Log out
          </button>
        </div>
      </aside>

      {/* Page content */}
      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        className="min-w-0 outline-none lg:pl-64"
      >
        <div className="mx-auto w-full max-w-[96rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <header className="mb-6">
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="text-2xl font-bold outline-none sm:text-3xl"
            >
              {pageTitle}
            </h1>
            <p className="mt-1 text-fg-muted">{currentTab.description}</p>
          </header>
          <ActivePage user={{ username: displayName, role }} />
        </div>
      </main>
    </div>
  );
}

export default App;

import { useEffect, useRef, useState } from "react";
import LoginPage from "./pages/LoginPage";
import CustomerPage from "./pages/CustomerPage";
import DashboardPage from "./pages/DashboardPage";
import UnitsPage from "./pages/UnitsPage";
import CustomersPage from "./pages/CustomersPage";
import RatesPage from "./pages/RatesPage";
import SessionsPage from "./pages/SessionsPage";
import ReportsPage from "./pages/ReportsPage";
import LogsPage from "./pages/LogsPage";
import StaffPage from "./pages/StaffPage";

const icons = {
  dashboard:
    "M2.25 12l8.954-8.955a1.126 1.126 0 011.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25",
  sessions: "M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z",
  units:
    "M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 12V5.25",
  customers:
    "M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z",
  rates:
    "M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z M6 6h.008v.008H6V6z",
  reports:
    "M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z",
  logs: "M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z",
  staff:
    "M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z",
  logout:
    "M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75",
  menu: "M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5",
  close: "M6 18L18 6M6 6l12 12"
};

function Icon({ name, className = "h-5 w-5" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}

const tabs = [
  { key: "dashboard", label: "Dashboard", component: DashboardPage },
  { key: "sessions", label: "Sessions", component: SessionsPage },
  { key: "units", label: "Units", component: UnitsPage },
  { key: "customers", label: "Customers", component: CustomersPage },
  { key: "rates", label: "Rates", component: RatesPage },
  { key: "reports", label: "Reports", component: ReportsPage, adminOnly: true },
  { key: "logs", label: "Logs", component: LogsPage, adminOnly: true }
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [hash, setHash] = useState(window.location.hash);
  const menuRef = useRef(null);

  // Switch between the staff app and the customer page when the URL hash changes
  useEffect(() => {
    function handleHash() {
      setHash(window.location.hash);
    }
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);

  // Close the profile menu when clicking outside it, and close menus with Escape
  useEffect(() => {
    function handleClick(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    }
    function handleKey(event) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setSidebarOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  function goTo(key) {
    setActive(key);
    setMenuOpen(false);
    setSidebarOpen(false);
  }

  function handleLogout() {
    localStorage.removeItem("netbay_token");
    setMenuOpen(false);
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

  const { role, username } = getUser();
  const isAdmin = role === "admin";
  const displayName = username || (isAdmin ? "admin" : "user");

  const visibleTabs = tabs.filter((tab) => !tab.adminOnly || isAdmin);
  const onStaffPage = active === "staff" && isAdmin;
  const currentTab =
    visibleTabs.find((tab) => tab.key === active) || visibleTabs[0];
  const ActivePage = onStaffPage ? StaffPage : currentTab.component;
  const pageTitle = onStaffPage ? "Create Staff Account" : currentTab.label;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Top bar (small screens only) */}
      <header className="flex items-center gap-3 bg-zinc-900 p-3 text-white lg:hidden">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open menu"
          className="rounded p-2 hover:bg-zinc-800"
        >
          <Icon name="menu" />
        </button>
        <span className="font-semibold">NetBay</span>
      </header>

      {/* Dark overlay behind the sidebar on small screens */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

            {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-52 flex-col border-r border-zinc-800 bg-zinc-900 text-zinc-100 transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-600 text-base font-bold text-white">
              N
            </span>
            <div>
              <p className="text-base font-semibold leading-tight">NetBay</p>
              <p className="text-[13px] leading-tight text-zinc-400">
                Rental Management
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            className="rounded p-1 hover:bg-zinc-800 lg:hidden"
          >
            <Icon name="close" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
          {visibleTabs.map((tab) => {
            const isActive = !onStaffPage && currentTab.key === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => goTo(tab.key)}
                aria-current={isActive ? "page" : undefined}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[15px] ${
                  isActive
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-100"
                }`}
              >
                <Icon
                  name={tab.key}
                  className={`h-[18px] w-[18px] ${
                    isActive ? "text-blue-400" : ""
                  }`}
                />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Profile (bottom) */}
        <div className="relative border-t border-zinc-800 p-3" ref={menuRef}>
          {menuOpen && (
            <div
              role="menu"
              className="absolute inset-x-3 bottom-full mb-2 rounded-lg border border-zinc-700 bg-zinc-800 py-1 shadow-lg"
            >
              {isAdmin && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => goTo("staff")}
                  className="flex w-full items-center gap-3 px-4 py-2 text-left text-[15px] text-zinc-100 hover:bg-zinc-700"
                >
                  <Icon name="staff" className="h-[18px] w-[18px]" />
                  Create Staff Account
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 px-4 py-2 text-left text-[15px] text-red-400 hover:bg-zinc-700"
              >
                <Icon name="logout" className="h-[18px] w-[18px]" />
                Log out
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-zinc-800"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 font-semibold text-white">
              {displayName.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">
                {displayName}
              </span>
              <span className="block text-[13px] capitalize text-zinc-400">
                {role || "user"}
              </span>
            </span>
            <span className="text-sm text-zinc-400">{menuOpen ? "▾" : "▴"}</span>
          </button>
        </div>
      </aside>

      {/* Page content */}
      <main className="min-w-0 lg:ml-52">
        <h1 className="mb-6 text-3xl font-bold">{pageTitle}</h1>
        <ActivePage user={{ username: displayName, role }} />
      </main>
    </div>
  );
}

export default App;
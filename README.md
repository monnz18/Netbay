# NetBay

Rental manager for internet cafes and gaming lounges. Staff start and end timed sessions on PCs, consoles and arcade machines, bill customers, and track income. Customers can sign in to a small portal to watch their own timer.

- **Server:** Express 5, MySQL, JWT login
- **Client:** React 19, Vite, Tailwind 4, Recharts (dark theme)

## Features

- **Dashboard:** unit tiles split into PCs and Consoles & Arcade. Click a tile to open the side window, pick a customer (type a name or ID, or use the dropdown) and start or end a session.
- **One unit per customer:** a customer already in a session cannot be picked again.
- **Prepaid balance and top-ups:** used first when a session ends. Top-ups are not income until the time is used.
- **Pay later:** whatever the balance doesn't cover is tracked as unpaid and collected later (partial payments allowed) from the Unpaid page.
- **Units, Customers, Rates, Sessions, Reports, Logs and Staff** pages. Reports, Logs and Staff are admin only.
- **Customer portal** (`#customer`): sign in with an account number to see time left, balance and a floating timer.
- **Audit log** of logins, changes, payments and lockouts.
- **Login rate limiting:** 5 wrong passwords for one name, or 20 from one computer, blocks it for 15 minutes (kept in memory, reset on server restart).

## Requirements

- Node.js 18 or newer
- MySQL 8

## Setup

### 1. Database

Create the database and tables:

```bash
mysql -u root -p -e "CREATE DATABASE netbay_db"
mysql -u root -p netbay_db < server/schema.sql
```

`server/schema.sql` is for fresh installs and already includes everything. If you have an older database, run the files in `server/migrations/` in order (`001`, `002`, `003`) instead.

### 2. Server

```bash
cd server
npm install
```

Create `server/.env` from `server/.env.example` and fill it in:

| Variable | Meaning |
| --- | --- |
| `PORT` | Server port (default 5000) |
| `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL connection (`DB_NAME` is `netbay_db`) |
| `JWT_SECRET` | Long random text used to sign logins. Keep it secret |
| `CORS_ORIGIN` | Address of the web app, comma separated for several (default `http://localhost:5173`) |
| `TRUST_PROXY` | Set `true` only behind a proxy such as nginx |

Create the first admin account, then start the server:

```bash
node seed-admin.js     # creates admin / admin123
npm run dev            # or: npm start
```

**Change the `admin123` password right after the first login** (Staff page).

### 3. Client

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. The client talks to `http://localhost:5000/api` unless you copy `client/.env.example` to `client/.env` and set `VITE_API_URL`. Restart `npm run dev` after changing it.

To make a production build: `npm run build` (output in `client/dist`).

## Using it

1. Sign in as staff.
2. Add rates, then units, then customers.
3. On the Dashboard, click a unit, choose a customer and start the session.
4. End the session from the same window. The charge comes from the customer's balance first, and any rest is billed as cash or left unpaid.

Customers sign in at `#customer` (the link under the staff login) with their account number and password, and only while a session is running for them.

## Project layout

```
netbay/
  client/src/
    pages/         one file per screen
    components/    shared UI (buttons, dialogs, icons)
    services/api.js  API address and login tokens
    lib/format.js  money, dates, time helpers
  server/
    src/app.js     routes and CORS
    src/routes/    API endpoints
    src/middleware/ login checks (staff, admin, customer)
    src/utils/     billing, audit log, login limiter
    migrations/    SQL for upgrading older databases
    schema.sql     full schema for new installs
```

Money is stored and calculated in whole centavos on the server to avoid rounding errors.

## Testing guides

- `PREPAID_TESTING.md`: balance and top-up checks
- `PAY_LATER_TESTING.md`: unpaid tracking checks

## Notes

- Back up the database before running migrations.
- Login lockouts live in memory. Restart the server to clear them.
- Never commit `server/.env`.

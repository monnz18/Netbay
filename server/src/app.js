require("dotenv").config();
const express = require("express");
const cors = require("cors");
const {
  requireAuth,
  requireStaff,
  requireAdmin,
  requireCustomer
} = require("./middleware/auth");

const app = express();

// Addresses allowed to call this API. Set CORS_ORIGIN in server/.env
// (comma separated for more than one). Defaults to the local Vite app.
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

// Only turn this on when the server sits behind a proxy (nginx, a host like Render)
// so the login limiter sees each visitor's real address.
if (process.env.TRUST_PROXY === "true") app.set("trust proxy", 1);

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ message: "API is running" });
});

// Public routes (no token needed)
app.use("/api/auth", require("./routes/auth"));

// Customer portal (customer tokens only)
app.use("/api/customer", requireAuth, requireCustomer, require("./routes/customerPortal"));

// Staff routes (admin and staff tokens)
app.use("/api/units", requireAuth, requireStaff, require("./routes/units"));
app.use("/api/customers", requireAuth, requireStaff, require("./routes/customers"));
app.use("/api/rates", requireAuth, requireStaff, require("./routes/rates"));
app.use("/api/sessions", requireAuth, requireStaff, require("./routes/sessions"));
app.use("/api/payments", requireAuth, requireStaff, require("./routes/payments"));

// Admin-only routes
app.use("/api/reports", requireAuth, requireAdmin, require("./routes/reports"));
app.use("/api/logs", requireAuth, requireAdmin, require("./routes/logs"));
app.use("/api/users", requireAuth, requireAdmin, require("./routes/users"));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
const express = require("express");
const router = express.Router();
const db = require("../config/db");

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MODULES = ["Auth", "Units", "Customers", "Rates", "Sessions"];
const ACTIONS = [
  "Login",
  "Failed Login",
  "Created",
  "Updated",
  "Deleted",
  "Password Reset",
  "Session Started",
  "Session Ended"
];

// Admin only (requireAuth already ran in app.js)
router.use((req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Only an admin can view logs." });
  }
  next();
});

function buildFilters(query) {
  const conditions = [];
  const params = [];

  if (MODULES.includes(query.module)) {
    conditions.push("module = ?");
    params.push(query.module);
  }
  if (ACTIONS.includes(query.action)) {
    conditions.push("action = ?");
    params.push(query.action);
  }
  if (typeof query.username === "string" && query.username.trim() !== "") {
    conditions.push("username = ?");
    params.push(query.username.trim());
  }
  if (typeof query.search === "string" && query.search.trim() !== "") {
    const like = `%${query.search.trim()}%`;
    conditions.push("(description LIKE ? OR username LIKE ? OR record_ref LIKE ?)");
    params.push(like, like, like);
  }
  if (DATE_PATTERN.test(query.from || "")) {
    conditions.push("created_at >= ?");
    params.push(query.from);
  }
  if (DATE_PATTERN.test(query.to || "")) {
    conditions.push("created_at < DATE_ADD(?, INTERVAL 1 DAY)");
    params.push(query.to);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  return { where, params };
}

// GET: Latest 500 matching logs, plus the total number of matches
router.get("/", async (req, res) => {
  try {
    const { where, params } = buildFilters(req.query);

    const [logs] = await db.query(
      `SELECT id, username, action, module, record_ref, description, created_at
       FROM audit_logs
       ${where}
       ORDER BY id DESC
       LIMIT 500`,
      params
    );
    const [count] = await db.query(
      `SELECT COUNT(*) AS total FROM audit_logs ${where}`,
      params
    );

    res.json({ logs, total: count[0].total });
  } catch (error) {
    console.error("Error loading logs:", error);
    res.status(500).json({ message: "Failed to load logs" });
  }
});

// GET: Usernames that appear in the logs (for the User filter)
router.get("/users", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT DISTINCT username FROM audit_logs
       WHERE username IS NOT NULL
       ORDER BY username`
    );
    res.json(rows.map((row) => row.username));
  } catch (error) {
    console.error("Error loading log users:", error);
    res.status(500).json({ message: "Failed to load users" });
  }
});

module.exports = router;
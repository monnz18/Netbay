const express = require("express");
const router = express.Router();
const db = require("../config/db");

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function readDates(query) {
  const from = DATE_PATTERN.test(query.from || "") ? query.from : null;
  const to = DATE_PATTERN.test(query.to || "") ? query.to : null;
  return { from, to };
}

// GET: Income grouped by day (optional ?from= and ?to=)
router.get("/daily-income", async (req, res) => {
  try {
    const { from, to } = readDates(req.query);
    const conditions = [];
    const params = [];

    if (from) {
      conditions.push("paid_at >= ?");
      params.push(from);
    }
    if (to) {
      conditions.push("paid_at < DATE_ADD(?, INTERVAL 1 DAY)");
      params.push(to);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const [rows] = await db.query(
      `SELECT DATE_FORMAT(paid_at, '%Y-%m-%d') AS income_date,
              COUNT(*) AS transactions,
              SUM(amount) AS total
       FROM payments
       ${where}
       GROUP BY income_date
       ORDER BY income_date DESC`,
      params
    );
    res.json(rows);
  } catch (error) {
    console.error("Error loading daily income:", error);
    res.status(500).json({ message: "Failed to load daily income" });
  }
});

// GET: Income by payment method, plus prepaid top-ups received (optional ?from= and ?to=)
router.get("/payment-summary", async (req, res) => {
  try {
    const { from, to } = readDates(req.query);

    const payConditions = [];
    const payParams = [];
    const topConditions = ["type = 'Top-up'"];
    const topParams = [];
    if (from) {
      payConditions.push("paid_at >= ?");
      payParams.push(from);
      topConditions.push("created_at >= ?");
      topParams.push(from);
    }
    if (to) {
      payConditions.push("paid_at < DATE_ADD(?, INTERVAL 1 DAY)");
      payParams.push(to);
      topConditions.push("created_at < DATE_ADD(?, INTERVAL 1 DAY)");
      topParams.push(to);
    }
    const payWhere = payConditions.length ? `WHERE ${payConditions.join(" AND ")}` : "";

    const [methods] = await db.query(
      `SELECT method, COUNT(*) AS transactions, SUM(amount) AS total,
              SUM(paid_from_balance) AS from_balance
       FROM payments
       ${payWhere}
       GROUP BY method
       ORDER BY total DESC`,
      payParams
    );

    const [topups] = await db.query(
      `SELECT COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total
       FROM balance_transactions
       WHERE ${topConditions.join(" AND ")}`,
      topParams
    );

    const [[owed]] = await db.query(
      "SELECT COALESCE(SUM(balance), 0) AS total FROM customers"
    );

    const [[unpaid]] = await db.query(
      "SELECT COALESCE(SUM(cash_due - cash_collected), 0) AS total FROM payments"
    );

    res.json({
      methods,
      topups: topups[0],
      prepaid_outstanding: owed.total,
      unpaid_outstanding: unpaid.total
    });
  } catch (error) {
    console.error("Error loading payment summary:", error);
    res.status(500).json({ message: "Failed to load payment summary" });
  }
});

// GET: Usage per unit (optional ?from=, ?to=, ?unit_id=)
router.get("/unit-usage", async (req, res) => {
  try {
    const { from, to } = readDates(req.query);
    const { unit_id } = req.query;
    const params = [];
    const joinConditions = ["s.status = 'Completed'"];

    if (from) {
      joinConditions.push("s.end_time >= ?");
      params.push(from);
    }
    if (to) {
      joinConditions.push("s.end_time < DATE_ADD(?, INTERVAL 1 DAY)");
      params.push(to);
    }

    let where = "";
    if (unit_id !== undefined && unit_id !== "") {
      if (!Number.isInteger(Number(unit_id))) {
        return res.status(400).json({ message: "Invalid unit ID." });
      }
      where = "WHERE u.id = ?";
      params.push(Number(unit_id));
    }

    const [rows] = await db.query(
      `SELECT u.id, u.unit_number,
              COUNT(s.id) AS total_sessions,
              COALESCE(SUM(s.duration_minutes), 0) AS total_minutes,
              COALESCE(SUM(s.amount_due), 0) AS total_income
       FROM units u
       LEFT JOIN sessions s ON s.unit_id = u.id AND ${joinConditions.join(" AND ")}
       ${where}
       GROUP BY u.id, u.unit_number
       ORDER BY u.unit_number`,
      params
    );
    res.json(rows);
  } catch (error) {
    console.error("Error loading unit usage:", error);
    res.status(500).json({ message: "Failed to load unit usage" });
  }
});

module.exports = router;
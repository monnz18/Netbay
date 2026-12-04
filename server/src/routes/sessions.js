const express = require("express");
const router = express.Router();
const db = require("../config/db");
const { actorOf, addLog } = require("../utils/logger");
const { endActiveSession } = require("../utils/sessionService");

// GET: Session history (add ?status=Active to filter)
router.get("/", async (req, res) => {
  try {
    const { status } = req.query;
    const params = [];
    let where = "";
    if (status === "Active" || status === "Completed") {
      where = "WHERE s.status = ?";
      params.push(status);
    }
    const [sessions] = await db.query(
      `SELECT s.*, u.unit_number, c.full_name AS customer_name,
              p.id AS payment_id, p.cash_due, p.cash_collected
       FROM sessions s
       JOIN units u ON u.id = s.unit_id
       JOIN customers c ON c.id = s.customer_id
       LEFT JOIN payments p ON p.session_id = s.id
       ${where}
       ORDER BY s.id DESC`,
      params
    );
    res.json(sessions);
  } catch (error) {
    console.error("Error loading sessions:", error);
    res.status(500).json({ message: "Failed to load sessions" });
  }
});

// POST: Start a session (uses the unit's own rate)
router.post("/start", async (req, res) => {
  const { unit_id, customer_id } = req.body;

  if (!Number.isInteger(Number(unit_id)) || !Number.isInteger(Number(customer_id))) {
    return res.status(400).json({ message: "Please select a unit and a customer." });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [units] = await conn.query(
      `SELECT u.unit_number, u.status, u.rate_id, r.hourly_rate
       FROM units u
       JOIN rates r ON r.id = u.rate_id
       WHERE u.id = ?
       FOR UPDATE`,
      [Number(unit_id)]
    );
    if (units.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Unit not found." });
    }
    const unit = units[0];

    if (unit.status !== "Available") {
      await conn.rollback();
      return res.status(409).json({ message: "This unit is not available." });
    }

    const [customers] = await conn.query(
      "SELECT full_name, account_number FROM customers WHERE id = ?",
      [Number(customer_id)]
    );
    if (customers.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Customer not found." });
    }
    const customer = customers[0];

    // One customer, one unit at a time. A locking read sees the latest data, so a
    // session another staff member just started is not missed.
    const [running] = await conn.query(
      `SELECT unit_id FROM sessions
       WHERE customer_id = ? AND status = 'Active'
       LIMIT 1
       FOR UPDATE`,
      [Number(customer_id)]
    );
    if (running.length > 0) {
      const [runningUnit] = await conn.query(
        "SELECT unit_number FROM units WHERE id = ?",
        [running[0].unit_id]
      );
      await conn.rollback();
      return res.status(409).json({
        message: `${customer.full_name} is already using ${
          runningUnit[0]?.unit_number || "another unit"
        }. End that session first.`
      });
    }

    const [result] = await conn.query(
      `INSERT INTO sessions (unit_id, customer_id, rate_id, hourly_rate, start_time)
       VALUES (?, ?, ?, ?, NOW())`,
      [Number(unit_id), Number(customer_id), unit.rate_id, unit.hourly_rate]
    );

    await conn.query("UPDATE units SET status = 'In Use' WHERE id = ?", [Number(unit_id)]);

    await addLog(conn, {
      ...actorOf(req),
      action: "Session Started",
      module: "Sessions",
      recordRef: unit.unit_number,
      description: `Started session #${result.insertId} on ${unit.unit_number} for ${customer.account_number} (${customer.full_name}) at PHP ${Number(unit.hourly_rate).toFixed(2)} per hour`
    });

    await conn.commit();
    res.status(201).json({ message: "Session started", id: result.insertId });
  } catch (error) {
    await conn.rollback();
    if (error.code === "ER_LOCK_DEADLOCK") {
      return res
        .status(409)
        .json({ message: "Another change was happening at the same time. Please try again." });
    }
    console.error("Error starting session:", error);
    res.status(500).json({ message: "Failed to start session" });
  } finally {
    conn.release();
  }
});

// POST: End a session and record the payment (staff)
router.post("/:id/end", async (req, res) => {
  const { id } = req.params;

  if (!Number.isInteger(Number(id)) || Number(id) < 1) {
    return res.status(400).json({ message: "Invalid session ID." });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const result = await endActiveSession(conn, {
      sessionId: Number(id),
      actor: actorOf(req)
    });

    if (!result) {
      await conn.rollback();
      return res.status(404).json({ message: "Active session not found." });
    }

    await conn.commit();
    res.json({
      message: "Session ended",
      duration_minutes: result.minutes,
      amount: result.amount,
      payment_id: result.payment_id,
      paid_from_balance: result.paid_from_balance,
      cash_due: result.cash_due,
      balance_after: result.balance_after
    });
  } catch (error) {
    await conn.rollback();
    console.error("Error ending session:", error);
    res.status(500).json({ message: "Failed to end session" });
  } finally {
    conn.release();
  }
});

module.exports = router;
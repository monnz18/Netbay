const express = require("express");
const router = express.Router();
const db = require("../config/db");
const { endActiveSession } = require("../utils/sessionService");

// GET: the logged-in customer's own active session (null if none)
router.get("/session", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT s.id, s.start_time, s.hourly_rate,
              u.unit_number, c.full_name, c.account_number, c.balance,
              TIMESTAMPDIFF(SECOND, s.start_time, NOW()) AS seconds
       FROM sessions s
       JOIN units u ON u.id = s.unit_id
       JOIN customers c ON c.id = s.customer_id
       WHERE s.customer_id = ? AND s.status = 'Active'
       ORDER BY s.id DESC
       LIMIT 1`,
      [Number(req.user.id)]
    );
    res.json({ session: rows[0] || null });
  } catch (error) {
    console.error("Error loading customer session:", error);
    res.status(500).json({ message: "Failed to load session" });
  }
});

// POST: customer logout, which ends their own active session and records the payment
router.post("/logout", async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const result = await endActiveSession(conn, {
      customerId: Number(req.user.id),
      actor: { userId: null, username: req.user.username },
      via: "customer logout"
    });

    if (!result) {
      await conn.rollback();
      return res.status(404).json({ message: "No active session found." });
    }

    await conn.commit();
    res.json({
      message: "Session ended",
      duration_minutes: result.minutes,
      amount: result.amount,
      paid_from_balance: result.paid_from_balance,
      cash_due: result.cash_due,
      balance_after: result.balance_after,
      unit_number: result.unit_number
    });
  } catch (error) {
    await conn.rollback();
    console.error("Error ending customer session:", error);
    res.status(500).json({ message: "Failed to end session" });
  } finally {
    conn.release();
  }
});

module.exports = router;
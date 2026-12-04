const express = require("express");
const router = express.Router();
const db = require("../config/db");
const { actorOf, addLog } = require("../utils/logger");
const { toCents, fromCents } = require("../utils/sessionService");

// GET: Sessions where money is still owed, oldest first
router.get("/unpaid", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT p.id, p.session_id, p.amount, p.paid_from_balance,
              p.cash_due, p.cash_collected,
              (p.cash_due - p.cash_collected) AS outstanding,
              s.end_time, s.customer_id,
              u.unit_number, c.full_name, c.account_number
       FROM payments p
       JOIN sessions s ON s.id = p.session_id
       JOIN units u ON u.id = s.unit_id
       JOIN customers c ON c.id = s.customer_id
       WHERE p.cash_due > p.cash_collected
       ORDER BY s.end_time ASC, p.id ASC`
    );
    res.json(rows);
  } catch (error) {
    console.error("Error loading unpaid payments:", error);
    res.status(500).json({ message: "Failed to load unpaid payments" });
  }
});

// POST: Record cash collected for a payment (the full amount owed or part of it)
router.post("/:id/collect", async (req, res) => {
  const id = Number(req.params.id);
  const amount = Number(req.body.amount);
  const cents = Math.round(amount * 100);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: "Invalid payment ID." });
  }
  if (!Number.isFinite(amount) || cents < 1) {
    return res.status(400).json({ message: "Enter an amount greater than zero." });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Lock the row so two staff members cannot collect the same money twice
    const [rows] = await conn.query(
      `SELECT p.cash_due, p.cash_collected, s.id AS session_id,
              u.unit_number, c.full_name, c.account_number
       FROM payments p
       JOIN sessions s ON s.id = p.session_id
       JOIN units u ON u.id = s.unit_id
       JOIN customers c ON c.id = s.customer_id
       WHERE p.id = ?
       FOR UPDATE`,
      [id]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Payment not found." });
    }
    const payment = rows[0];
    const outstandingCents = toCents(payment.cash_due) - toCents(payment.cash_collected);

    if (outstandingCents <= 0) {
      await conn.rollback();
      return res.status(409).json({ message: "This payment is already fully collected." });
    }
    if (cents > outstandingCents) {
      await conn.rollback();
      return res.status(400).json({
        message: `That is more than what is owed (PHP ${fromCents(outstandingCents).toFixed(2)}).`
      });
    }

    const collectedCents = toCents(payment.cash_collected) + cents;
    await conn.query(
      "UPDATE payments SET cash_collected = ?, collected_at = NOW() WHERE id = ?",
      [fromCents(collectedCents), id]
    );

    const remaining = outstandingCents - cents;
    await addLog(conn, {
      ...actorOf(req),
      action: "Payment Collected",
      module: "Sessions",
      recordRef: payment.unit_number,
      description: `Collected PHP ${fromCents(cents).toFixed(2)} from ${payment.account_number} (${payment.full_name}) for session #${payment.session_id} on ${payment.unit_number}. ${
        remaining === 0 ? "Fully paid" : `PHP ${fromCents(remaining).toFixed(2)} still owed`
      }`
    });

    await conn.commit();
    res.json({ message: "Payment recorded", outstanding: fromCents(remaining) });
  } catch (error) {
    await conn.rollback();
    console.error("Error collecting payment:", error);
    res.status(500).json({ message: "Failed to record payment" });
  } finally {
    conn.release();
  }
});

module.exports = router;

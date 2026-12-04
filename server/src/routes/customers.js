const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const db = require("../config/db");
const { actorOf, addLog, addLogSafe, diffText } = require("../utils/logger");
const { requireAdmin } = require("../middleware/auth");
const { toCents, fromCents } = require("../utils/sessionService");

const TOPUP_METHODS = ["Cash", "GCash", "Other"];
const MAX_TOPUP_CENTS = 5000000; // PHP 50,000 in one go

function isValid({ full_name }) {
  return typeof full_name === "string" && full_name.trim() !== "";
}

function isValidPassword(password) {
  return (
    typeof password === "string" &&
    password.length >= 6 &&
    password.length <= 72
  );
}

// GET: Load all customers (the password hash is never returned)
router.get("/", async (req, res) => {
  try {
    const [customers] = await db.query(
      `SELECT id, full_name, contact_number, email, account_number, created_at, balance,
              (SELECT COALESCE(SUM(p.cash_due - p.cash_collected), 0)
               FROM payments p JOIN sessions s ON s.id = p.session_id
               WHERE s.customer_id = customers.id) AS unpaid,
              (password_hash IS NOT NULL) AS has_password
       FROM customers
       ORDER BY id ASC`
    );
    res.json(customers);
  } catch (error) {
    console.error("Error loading customers:", error);
    res.status(500).json({ message: "Failed to load customers" });
  }
});

// POST: Add a customer (account number is assigned automatically)
router.post("/", async (req, res) => {
  if (!isValid(req.body)) {
    return res.status(400).json({ message: "Please enter valid customer details." });
  }
  if (!isValidPassword(req.body.password)) {
    return res.status(400).json({ message: "Password must be 6 to 72 characters." });
  }

  const { full_name, contact_number, email, password } = req.body;
  const conn = await db.getConnection();

  try {
    const passwordHash = await bcrypt.hash(password, 10);

    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO customers (full_name, contact_number, email, password_hash)
       VALUES (?, ?, ?, ?)`,
      [full_name.trim(), contact_number || "", email || "", passwordHash]
    );

    const accountNumber = `C-${String(result.insertId).padStart(4, "0")}`;

    await conn.query(
      "UPDATE customers SET account_number = ? WHERE id = ?",
      [accountNumber, result.insertId]
    );

    await addLog(conn, {
      ...actorOf(req),
      action: "Created",
      module: "Customers",
      recordRef: accountNumber,
      description: `Added customer ${full_name.trim()} (${accountNumber})`
    });

    await conn.commit();
    res.status(201).json({
      message: "Customer saved successfully",
      id: result.insertId,
      account_number: accountNumber
    });
  } catch (error) {
    await conn.rollback();
    console.error("Error saving customer:", error);
    res.status(500).json({ message: "Failed to save customer" });
  } finally {
    conn.release();
  }
});

// PUT: Update a customer (account number and password are not changed here)
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!Number.isInteger(Number(id)) || Number(id) < 1 || !isValid(req.body)) {
      return res.status(400).json({ message: "Please enter valid customer details." });
    }
    const { full_name, contact_number, email } = req.body;

    const [current] = await db.query(
      "SELECT full_name, contact_number, email, account_number FROM customers WHERE id = ?",
      [Number(id)]
    );
    if (current.length === 0) {
      return res.status(404).json({ message: "Customer not found." });
    }
    const before = current[0];

    await db.query(
      `UPDATE customers
       SET full_name = ?, contact_number = ?, email = ?
       WHERE id = ?`,
      [full_name.trim(), contact_number || "", email || "", Number(id)]
    );

    const changes = [
      diffText("name", before.full_name, full_name.trim()),
      (before.contact_number || "") !== (contact_number || "")
        ? "contact number changed"
        : null,
      (before.email || "") !== (email || "") ? "email changed" : null
    ].filter(Boolean);

    if (changes.length > 0) {
      await addLogSafe({
        ...actorOf(req),
        action: "Updated",
        module: "Customers",
        recordRef: before.account_number,
        description: `Updated customer ${before.account_number}: ${changes.join("; ")}`
      });
    }

    res.json({ message: "Customer updated successfully" });
  } catch (error) {
    console.error("Error updating customer:", error);
    res.status(500).json({ message: "Failed to update customer" });
  }
});

// Changes a balance inside a transaction and records it. Locks the customer row
// so two staff members (or a session ending) cannot overwrite each other.
// Returns null if the customer does not exist, or { error } if it would go below zero.
async function changeBalance(req, { customerId, deltaCents, type, method = null, note = null }) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      "SELECT full_name, account_number, balance FROM customers WHERE id = ? FOR UPDATE",
      [customerId]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return null;
    }
    const customer = rows[0];
    const afterCents = toCents(customer.balance) + deltaCents;
    if (afterCents < 0) {
      await conn.rollback();
      return { error: "That would make the balance negative." };
    }

    const actor = actorOf(req);
    await conn.query("UPDATE customers SET balance = ? WHERE id = ?", [
      fromCents(afterCents),
      customerId
    ]);
    await conn.query(
      `INSERT INTO balance_transactions
         (customer_id, type, amount, balance_after, method, user_id, username, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        customerId,
        type,
        fromCents(deltaCents),
        fromCents(afterCents),
        method,
        actor.userId,
        actor.username,
        note
      ]
    );

    const verb = deltaCents >= 0 ? "added" : "removed";
    await addLog(conn, {
      ...actor,
      action: type === "Top-up" ? "Top-up" : "Balance Adjusted",
      module: "Customers",
      recordRef: customer.account_number,
      description: `${type}: PHP ${fromCents(Math.abs(deltaCents)).toFixed(2)} ${verb} ${
        deltaCents >= 0 ? "to" : "from"
      } ${customer.account_number} (${customer.full_name})${method ? ` via ${method}` : ""}${
        note ? `. Note: ${note}` : ""
      }. New balance PHP ${fromCents(afterCents).toFixed(2)}`
    });

    await conn.commit();
    return { balance: fromCents(afterCents) };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

// POST: Top up a customer's balance (admin and staff)
router.post("/:id/topup", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const amount = Number(req.body.amount);
    const method = req.body.method;

    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ message: "Invalid customer ID." });
    }
    const cents = Math.round(amount * 100);
    if (!Number.isFinite(amount) || cents < 100 || cents > MAX_TOPUP_CENTS) {
      return res
        .status(400)
        .json({ message: "Enter an amount from PHP 1 to PHP 50,000." });
    }
    if (!TOPUP_METHODS.includes(method)) {
      return res.status(400).json({ message: "Choose how the customer paid." });
    }

    const result = await changeBalance(req, {
      customerId: id,
      deltaCents: cents,
      type: "Top-up",
      method
    });
    if (!result) return res.status(404).json({ message: "Customer not found." });

    res.json({ message: "Balance topped up", balance: result.balance });
  } catch (error) {
    console.error("Error topping up balance:", error);
    res.status(500).json({ message: "Failed to top up balance" });
  }
});

// POST: Correct a balance, up or down (admin only, a reason is required)
router.post("/:id/adjust", requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const amount = Number(req.body.amount);
    const note = String(req.body.note || "").trim();

    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ message: "Invalid customer ID." });
    }
    const cents = Math.round(amount * 100);
    if (!Number.isFinite(amount) || cents === 0 || Math.abs(cents) > MAX_TOPUP_CENTS) {
      return res.status(400).json({
        message: "Enter an amount that is not zero and no more than PHP 50,000."
      });
    }
    if (note.length < 3 || note.length > 200) {
      return res.status(400).json({ message: "Please give a reason (3 to 200 characters)." });
    }

    const result = await changeBalance(req, {
      customerId: id,
      deltaCents: cents,
      type: "Adjustment",
      note
    });
    if (!result) return res.status(404).json({ message: "Customer not found." });
    if (result.error) return res.status(400).json({ message: result.error });

    res.json({ message: "Balance adjusted", balance: result.balance });
  } catch (error) {
    console.error("Error adjusting balance:", error);
    res.status(500).json({ message: "Failed to adjust balance" });
  }
});

// POST: Reset a customer's password (admin and staff, the old one is never shown)
router.post("/:id/reset-password", async (req, res) => {
  try {
    const { id } = req.params;
    const { new_password } = req.body;

    if (!Number.isInteger(Number(id)) || Number(id) < 1) {
      return res.status(400).json({ message: "Invalid customer ID." });
    }
    if (!isValidPassword(new_password)) {
      return res.status(400).json({ message: "Password must be 6 to 72 characters." });
    }

    const [current] = await db.query(
      "SELECT full_name, account_number FROM customers WHERE id = ?",
      [Number(id)]
    );
    if (current.length === 0) {
      return res.status(404).json({ message: "Customer not found." });
    }

    const passwordHash = await bcrypt.hash(new_password, 10);
    await db.query(
      "UPDATE customers SET password_hash = ? WHERE id = ?",
      [passwordHash, Number(id)]
    );

    // The log never contains the password
    await addLogSafe({
      ...actorOf(req),
      action: "Password Reset",
      module: "Customers",
      recordRef: current[0].account_number,
      description: `Reset password for ${current[0].account_number} (${current[0].full_name})`
    });

    res.json({ message: "Password reset successfully" });
  } catch (error) {
    console.error("Error resetting password:", error);
    res.status(500).json({ message: "Failed to reset password" });
  }
});

// DELETE: Remove a customer
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!Number.isInteger(Number(id)) || Number(id) < 1) {
      return res.status(400).json({ message: "Invalid customer ID." });
    }

    const [current] = await db.query(
      "SELECT full_name, account_number, balance FROM customers WHERE id = ?",
      [Number(id)]
    );
    if (current.length === 0) {
      return res.status(404).json({ message: "Customer not found." });
    }
    if (Number(current[0].balance) > 0) {
      return res.status(409).json({
        message: "This customer still has a prepaid balance. Settle it before deleting."
      });
    }

    await db.query("DELETE FROM customers WHERE id = ?", [Number(id)]);

    await addLogSafe({
      ...actorOf(req),
      action: "Deleted",
      module: "Customers",
      recordRef: current[0].account_number,
      description: `Deleted customer ${current[0].account_number} (${current[0].full_name})`
    });

    res.json({ message: "Customer deleted successfully" });
  } catch (error) {
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({
        message: "This customer has session history and cannot be deleted."
      });
    }
    console.error("Error deleting customer:", error);
    res.status(500).json({ message: "Failed to delete customer" });
  }
});

module.exports = router;
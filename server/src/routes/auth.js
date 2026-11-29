const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const router = express.Router();
const db = require("../config/db");
const { addLogSafe } = require("../utils/logger");

// Staff and admin login
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (typeof username !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Enter your username and password." });
    }

    const cleanName = username.trim().slice(0, 50);

    const [users] = await db.query("SELECT * FROM users WHERE username = ?", [cleanName]);
    const user = users[0];
    const ok = user && (await bcrypt.compare(password, user.password_hash));

    if (!ok) {
      await addLogSafe({
        userId: null,
        username: cleanName,
        action: "Failed Login",
        module: "Auth",
        recordRef: cleanName,
        description: `Failed login attempt for username "${cleanName}"`
      });
      return res.status(401).json({ message: "Invalid username or password." });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, username: user.username },
      process.env.JWT_SECRET,
      { expiresIn: "8h" }
    );

    await addLogSafe({
      userId: user.id,
      username: user.username,
      action: "Login",
      module: "Auth",
      recordRef: user.username,
      description: `User "${user.username}" logged in`
    });

    res.json({ token, username: user.username, role: user.role });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Login failed" });
  }
});

// Customer login (needs an active session started by staff)
router.post("/customer-login", async (req, res) => {
  try {
    const { account_number, password } = req.body;
    if (typeof account_number !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Enter your account number and password." });
    }

    const account = account_number.trim().toUpperCase().slice(0, 30);

    const [customers] = await db.query(
      "SELECT id, full_name, account_number, password_hash FROM customers WHERE account_number = ?",
      [account]
    );
    const customer = customers[0];
    const ok =
      customer &&
      customer.password_hash &&
      (await bcrypt.compare(password, customer.password_hash));

    if (!ok) {
      await addLogSafe({
        userId: null,
        username: account,
        action: "Failed Login",
        module: "Auth",
        recordRef: account,
        description: `Failed customer login attempt for account "${account}"`
      });
      return res.status(401).json({ message: "Invalid account number or password." });
    }

    const [active] = await db.query(
      "SELECT id FROM sessions WHERE customer_id = ? AND status = 'Active' LIMIT 1",
      [customer.id]
    );
    if (active.length === 0) {
      return res.status(403).json({
        message: "No active session. Please ask staff to start one for you."
      });
    }

    // username holds the account number so logs show who did the action
    const token = jwt.sign(
      { id: customer.id, role: "customer", username: customer.account_number },
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    await addLogSafe({
      userId: null,
      username: customer.account_number,
      action: "Login",
      module: "Auth",
      recordRef: customer.account_number,
      description: `Customer ${customer.account_number} (${customer.full_name}) logged in`
    });

    res.json({
      token,
      role: "customer",
      account_number: customer.account_number,
      full_name: customer.full_name
    });
  } catch (error) {
    console.error("Customer login error:", error);
    res.status(500).json({ message: "Login failed" });
  }
});

module.exports = router;
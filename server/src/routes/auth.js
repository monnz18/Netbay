const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const router = express.Router();
const db = require("../config/db");
const { addLogSafe } = require("../utils/logger");
const { limiter, blockedMessage } = require("../utils/loginLimiter");

// Staff and admin login
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (typeof username !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Enter your username and password." });
    }

    const cleanName = username.trim().slice(0, 50);

    // Refuse before touching the password if this computer is locked out
    const gate = limiter.check("staff", req.ip, cleanName);
    if (gate.blocked) {
      res.set("Retry-After", String(gate.retryAfterSec));
      return res.status(429).json({ message: blockedMessage(gate.retryAfterSec) });
    }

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
      if (limiter.fail("staff", req.ip, cleanName).justLocked) {
        await addLogSafe({
          userId: null,
          username: cleanName,
          action: "Login Locked",
          module: "Auth",
          recordRef: cleanName,
          description: `Too many failed logins for "${cleanName}" from ${req.ip}. Blocked for 15 minutes`
        });
      }
      return res.status(401).json({ message: "Invalid username or password." });
    }

    limiter.succeed("staff", req.ip, cleanName);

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

    const gate = limiter.check("customer", req.ip, account);
    if (gate.blocked) {
      res.set("Retry-After", String(gate.retryAfterSec));
      return res.status(429).json({ message: blockedMessage(gate.retryAfterSec) });
    }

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
      if (limiter.fail("customer", req.ip, account).justLocked) {
        await addLogSafe({
          userId: null,
          username: account,
          action: "Login Locked",
          module: "Auth",
          recordRef: account,
          description: `Too many failed logins for account "${account}" from ${req.ip}. Blocked for 15 minutes`
        });
      }
      return res.status(401).json({ message: "Invalid account number or password." });
    }

    limiter.succeed("customer", req.ip, account);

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
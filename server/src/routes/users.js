const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const db = require("../config/db");
const { actorOf, addLogSafe } = require("../utils/logger");

const USERNAME_PATTERN = /^[a-zA-Z0-9_.]{3,30}$/;

// Admin only (requireAuth already ran in app.js)
router.use((req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ message: "Only an admin can manage accounts." });
  }
  next();
});

// POST: Create a staff account (the role is always "staff")
router.post("/staff", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (typeof username !== "string" || !USERNAME_PATTERN.test(username.trim())) {
      return res.status(400).json({
        message: "Username must be 3 to 30 characters: letters, numbers, dot, or underscore."
      });
    }
    if (typeof password !== "string" || password.length < 8 || password.length > 72) {
      return res.status(400).json({ message: "Password must be 8 to 72 characters." });
    }

    const cleanName = username.trim();
    const passwordHash = await bcrypt.hash(password, 10);

    const [result] = await db.query(
      "INSERT INTO users (username, password_hash, role) VALUES (?, ?, 'staff')",
      [cleanName, passwordHash]
    );

    // The log never contains the password
    await addLogSafe({
      ...actorOf(req),
      action: "Created",
      module: "Auth",
      recordRef: cleanName,
      description: `Created staff account "${cleanName}"`
    });

    res.status(201).json({
      message: "Staff account created successfully",
      id: result.insertId,
      username: cleanName
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "That username is already taken." });
    }
    console.error("Error creating staff account:", error);
    res.status(500).json({ message: "Failed to create staff account" });
  }
});

module.exports = router;
const express = require("express");
const router = express.Router();
const db = require("../config/db");
const { actorOf, addLog, addLogSafe, diffText } = require("../utils/logger");

const STATUSES = ["Available", "In Use", "Maintenance"];
const TYPES = ["PC", "Console", "Arcade"];

function buildNumber(type, n) {
  return `${type}-${String(n).padStart(2, "0")}`;
}

function numberOf(unitNumber) {
  const match = /(\d+)$/.exec(unitNumber);
  return match ? Number(match[1]) : 0;
}

function isValidRateId(rate_id) {
  return Number.isInteger(Number(rate_id)) && Number(rate_id) >= 1;
}

// GET: Load all units with their rate
router.get("/", async (req, res) => {
  try {
    const [units] = await db.query(
      `SELECT u.*, r.name AS rate_name, r.hourly_rate
       FROM units u
       JOIN rates r ON r.id = u.rate_id
       ORDER BY u.unit_number`
    );
    res.json(units);
  } catch (error) {
    console.error("Error loading units:", error);
    res.status(500).json({ message: "Failed to load units" });
  }
});

// POST: Add a unit (takes the lowest free number of its type)
router.post("/", async (req, res) => {
  const { unit_type, specifications, rate_id } = req.body;
  const status = req.body.status || "Available";

  if (!TYPES.includes(unit_type) || !STATUSES.includes(status) || !isValidRateId(rate_id)) {
    return res.status(400).json({ message: "Please enter valid unit details." });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rates] = await conn.query("SELECT name FROM rates WHERE id = ?", [Number(rate_id)]);
    if (rates.length === 0) {
      await conn.rollback();
      return res.status(400).json({ message: "Selected rate does not exist." });
    }

    const [existing] = await conn.query(
      "SELECT unit_number FROM units WHERE unit_type = ? FOR UPDATE",
      [unit_type]
    );
    const taken = new Set(existing.map((row) => numberOf(row.unit_number)));
    let next = 1;
    while (taken.has(next)) next += 1;
    const unitNumber = buildNumber(unit_type, next);

    const [result] = await conn.query(
      `INSERT INTO units (unit_number, unit_type, specifications, status, rate_id)
       VALUES (?, ?, ?, ?, ?)`,
      [unitNumber, unit_type, specifications || "", status, Number(rate_id)]
    );

    await addLog(conn, {
      ...actorOf(req),
      action: "Created",
      module: "Units",
      recordRef: unitNumber,
      description: `Added unit ${unitNumber} (status ${status}, rate ${rates[0].name})`
    });

    await conn.commit();
    res.status(201).json({
      message: "Unit saved successfully",
      id: result.insertId,
      unit_number: unitNumber
    });
  } catch (error) {
    await conn.rollback();
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "That unit number was just taken. Please try again." });
    }
    console.error("Error saving unit:", error);
    res.status(500).json({ message: "Failed to save unit" });
  } finally {
    conn.release();
  }
});

// PUT: Update a unit (specifications, status, rate). Type and number never change here.
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { specifications, status, rate_id } = req.body;

    if (
      !Number.isInteger(Number(id)) ||
      Number(id) < 1 ||
      !STATUSES.includes(status) ||
      !isValidRateId(rate_id)
    ) {
      return res.status(400).json({ message: "Please enter valid unit details." });
    }

    const [current] = await db.query(
      `SELECT u.unit_number, u.specifications, u.status, r.name AS rate_name
       FROM units u
       JOIN rates r ON r.id = u.rate_id
       WHERE u.id = ?`,
      [Number(id)]
    );
    if (current.length === 0) {
      return res.status(404).json({ message: "Unit not found." });
    }
    const before = current[0];

    const [rates] = await db.query("SELECT name FROM rates WHERE id = ?", [Number(rate_id)]);
    if (rates.length === 0) {
      return res.status(400).json({ message: "Selected rate does not exist." });
    }

    await db.query(
      "UPDATE units SET specifications = ?, status = ?, rate_id = ? WHERE id = ?",
      [specifications || "", status, Number(rate_id), Number(id)]
    );

    const changes = [
      diffText("status", before.status, status),
      diffText("rate", before.rate_name, rates[0].name),
      (before.specifications || "") !== (specifications || "")
        ? "specifications changed"
        : null
    ].filter(Boolean);

    if (changes.length > 0) {
      await addLogSafe({
        ...actorOf(req),
        action: "Updated",
        module: "Units",
        recordRef: before.unit_number,
        description: `Updated unit ${before.unit_number}: ${changes.join("; ")}`
      });
    }

    res.json({ message: "Unit updated successfully" });
  } catch (error) {
    console.error("Error updating unit:", error);
    res.status(500).json({ message: "Failed to update unit" });
  }
});

// DELETE: Remove a unit (other units keep their numbers)
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!Number.isInteger(Number(id)) || Number(id) < 1) {
      return res.status(400).json({ message: "Invalid unit ID." });
    }

    const [current] = await db.query("SELECT unit_number FROM units WHERE id = ?", [Number(id)]);
    if (current.length === 0) {
      return res.status(404).json({ message: "Unit not found." });
    }

    await db.query("DELETE FROM units WHERE id = ?", [Number(id)]);

    await addLogSafe({
      ...actorOf(req),
      action: "Deleted",
      module: "Units",
      recordRef: current[0].unit_number,
      description: `Deleted unit ${current[0].unit_number}`
    });

    res.json({ message: "Unit deleted successfully" });
  } catch (error) {
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({
        message: "This unit has session history and cannot be deleted. Set it to Maintenance instead."
      });
    }
    console.error("Error deleting unit:", error);
    res.status(500).json({ message: "Failed to delete unit" });
  }
});

module.exports = router;
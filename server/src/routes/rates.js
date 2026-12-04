const express = require("express");
const router = express.Router();
const db = require("../config/db");
const { actorOf, addLogSafe, diffText } = require("../utils/logger");

function isValid(name, hourly_rate) {
  return (
    typeof name === "string" &&
    name.trim() !== "" &&
    Number.isFinite(Number(hourly_rate)) &&
    Number(hourly_rate) > 0
  );
}

function money(value) {
  return `PHP ${Number(value).toFixed(2)}`;
}

// GET: Load all rates
router.get("/", async (req, res) => {
  try {
    const [rates] = await db.query("SELECT * FROM rates ORDER BY id ASC");
    res.json(rates);
  } catch (error) {
    console.error("Error loading rates:", error);
    res.status(500).json({ message: "Failed to load rates" });
  }
});

// POST: Add a rate
router.post("/", async (req, res) => {
  try {
    const { name, hourly_rate } = req.body;
    if (!isValid(name, hourly_rate)) {
      return res.status(400).json({ message: "Please enter a valid rate." });
    }
    const [result] = await db.query(
      "INSERT INTO rates (name, hourly_rate) VALUES (?, ?)",
      [name.trim(), Number(hourly_rate)]
    );

    await addLogSafe({
      ...actorOf(req),
      action: "Created",
      module: "Rates",
      recordRef: name.trim(),
      description: `Added rate "${name.trim()}" at ${money(hourly_rate)} per hour`
    });

    res.status(201).json({ message: "Rate saved successfully", id: result.insertId });
  } catch (error) {
    console.error("Error saving rate:", error);
    res.status(500).json({ message: "Failed to save rate" });
  }
});

// PUT: Update a rate (name and amount only; is_active is left unchanged)
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, hourly_rate } = req.body;
    if (!Number.isInteger(Number(id)) || Number(id) < 1 || !isValid(name, hourly_rate)) {
      return res.status(400).json({ message: "Please enter a valid rate." });
    }

    const [current] = await db.query(
      "SELECT name, hourly_rate FROM rates WHERE id = ?",
      [Number(id)]
    );
    if (current.length === 0) {
      return res.status(404).json({ message: "Rate not found." });
    }
    const before = current[0];

    await db.query(
      "UPDATE rates SET name = ?, hourly_rate = ? WHERE id = ?",
      [name.trim(), Number(hourly_rate), Number(id)]
    );

    const changes = [
      diffText("name", before.name, name.trim()),
      Number(before.hourly_rate) !== Number(hourly_rate)
        ? `hourly rate from ${money(before.hourly_rate)} to ${money(hourly_rate)}`
        : null
    ].filter(Boolean);

    if (changes.length > 0) {
      await addLogSafe({
        ...actorOf(req),
        action: "Updated",
        module: "Rates",
        recordRef: name.trim(),
        description: `Updated rate "${before.name}": ${changes.join("; ")}`
      });
    }

    res.json({ message: "Rate updated successfully" });
  } catch (error) {
    console.error("Error updating rate:", error);
    res.status(500).json({ message: "Failed to update rate" });
  }
});

// DELETE: Remove a rate (only if no unit uses it and no session was billed on it)
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!Number.isInteger(Number(id)) || Number(id) < 1) {
      return res.status(400).json({ message: "Invalid rate ID." });
    }

    const [current] = await db.query(
      "SELECT name, hourly_rate FROM rates WHERE id = ?",
      [Number(id)]
    );
    if (current.length === 0) {
      return res.status(404).json({ message: "Rate not found." });
    }

    const [[usage]] = await db.query(
      "SELECT COUNT(*) AS units FROM units WHERE rate_id = ?",
      [Number(id)]
    );
    if (Number(usage.units) > 0) {
      return res.status(409).json({
        message: `${usage.units} unit${usage.units === 1 ? " uses" : "s use"} this rate. Change their rate in the Units tab first.`
      });
    }

    await db.query("DELETE FROM rates WHERE id = ?", [Number(id)]);

    await addLogSafe({
      ...actorOf(req),
      action: "Deleted",
      module: "Rates",
      recordRef: current[0].name,
      description: `Deleted rate "${current[0].name}" (${money(current[0].hourly_rate)} per hour)`
    });

    res.json({ message: "Rate deleted successfully" });
  } catch (error) {
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({
        message: "This rate was used in past sessions, so it cannot be deleted."
      });
    }
    console.error("Error deleting rate:", error);
    res.status(500).json({ message: "Failed to delete rate" });
  }
});

module.exports = router;

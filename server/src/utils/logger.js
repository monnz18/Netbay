const db = require("../config/db");

// Who is doing the action (from the login token)
function actorOf(req) {
  return {
    userId: req.user?.id ?? null,
    username: req.user?.username ?? null
  };
}

// Writes a log row. Pass a transaction connection as executor to log inside a transaction.
async function addLog(executor, entry) {
  let username = entry.username || null;

  // Older login tokens have no username, so look it up
  if (!username && entry.userId) {
    const [rows] = await executor.query(
      "SELECT username FROM users WHERE id = ?",
      [entry.userId]
    );
    username = rows[0]?.username || null;
  }

  await executor.query(
    `INSERT INTO audit_logs (user_id, username, action, module, record_ref, description)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      entry.userId || null,
      username,
      entry.action,
      entry.module,
      entry.recordRef ? String(entry.recordRef).slice(0, 100) : null,
      String(entry.description).slice(0, 500)
    ]
  );
}

// Same, but a logging problem never breaks the real action
async function addLogSafe(entry) {
  try {
    await addLog(db, entry);
  } catch (error) {
    console.error("Failed to write log:", error);
  }
}

// Returns text like: status from "Available" to "Maintenance", or null if unchanged
function diffText(label, before, after) {
  if (String(before ?? "") === String(after ?? "")) return null;
  return `${label} from "${before ?? ""}" to "${after ?? ""}"`;
}

module.exports = { actorOf, addLog, addLogSafe, diffText };
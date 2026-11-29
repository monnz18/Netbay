const { addLog } = require("./logger");

// Ends an active session inside a transaction the caller already started.
// Pass sessionId (staff) or customerId (customer logout). Returns null if no active session matches.
async function endActiveSession(conn, { sessionId = null, customerId = null, actor, via = "" }) {
  if (sessionId === null && customerId === null) {
    throw new Error("sessionId or customerId is required");
  }

  const conditions = ["s.status = 'Active'"];
  const params = [];
  if (sessionId !== null) {
    conditions.push("s.id = ?");
    params.push(sessionId);
  }
  if (customerId !== null) {
    conditions.push("s.customer_id = ?");
    params.push(customerId);
  }

  const [rows] = await conn.query(
    `SELECT s.id, s.unit_id, s.hourly_rate,
            u.unit_number, c.full_name, c.account_number,
            TIMESTAMPDIFF(SECOND, s.start_time, NOW()) AS seconds
     FROM sessions s
     JOIN units u ON u.id = s.unit_id
     JOIN customers c ON c.id = s.customer_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY s.id DESC
     LIMIT 1
     FOR UPDATE`,
    params
  );
  if (rows.length === 0) return null;

  const session = rows[0];
  const minutes = Math.max(1, Math.ceil(session.seconds / 60));
  const amount = Math.round((minutes / 60) * Number(session.hourly_rate) * 100) / 100;

  await conn.query(
    `UPDATE sessions
     SET end_time = NOW(), duration_minutes = ?, amount_due = ?, status = 'Completed'
     WHERE id = ?`,
    [minutes, amount, session.id]
  );

  await conn.query(
    "INSERT INTO payments (session_id, amount) VALUES (?, ?)",
    [session.id, amount]
  );

  await conn.query("UPDATE units SET status = 'Available' WHERE id = ?", [session.unit_id]);

  await addLog(conn, {
    ...actor,
    action: "Session Ended",
    module: "Sessions",
    recordRef: session.unit_number,
    description: `Ended session #${session.id} on ${session.unit_number} for ${session.account_number} (${session.full_name}): ${minutes} min, PHP ${amount.toFixed(2)}${via ? ` (${via})` : ""}`
  });

  return { id: session.id, unit_number: session.unit_number, minutes, amount };
}

module.exports = { endActiveSession };
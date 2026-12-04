const { addLog } = require("./logger");

// Money is handled in whole centavos so decimals never drift
const toCents = (value) => Math.round(Number(value) * 100);
const fromCents = (cents) => cents / 100;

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
    `SELECT s.id, s.unit_id, s.customer_id, s.hourly_rate,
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

  // Take what it can from the customer's prepaid balance. The customer row is
  // locked so a top-up at the same moment cannot be lost.
  const [balanceRows] = await conn.query(
    "SELECT balance FROM customers WHERE id = ? FOR UPDATE",
    [session.customer_id]
  );
  const balanceCents = toCents(balanceRows[0]?.balance ?? 0);
  const amountCents = toCents(amount);
  const fromBalanceCents = Math.min(balanceCents, amountCents);
  const cashDueCents = amountCents - fromBalanceCents;
  const balanceAfterCents = balanceCents - fromBalanceCents;

  if (fromBalanceCents > 0) {
    await conn.query("UPDATE customers SET balance = ? WHERE id = ?", [
      fromCents(balanceAfterCents),
      session.customer_id
    ]);
    await conn.query(
      `INSERT INTO balance_transactions
         (customer_id, type, amount, balance_after, session_id, user_id, username, note)
       VALUES (?, 'Session charge', ?, ?, ?, ?, ?, ?)`,
      [
        session.customer_id,
        -fromCents(fromBalanceCents),
        fromCents(balanceAfterCents),
        session.id,
        actor?.userId ?? null,
        actor?.username ?? null,
        `Session on ${session.unit_number}`
      ]
    );
  }

  const method =
    cashDueCents === 0 ? "Balance" : fromBalanceCents > 0 ? "Balance + Cash" : "Cash";

  // cash_due is what is left to pay at the counter. It stays owed until staff
  // collect it (see routes/payments.js).
  const [payment] = await conn.query(
    `INSERT INTO payments (session_id, amount, method, paid_from_balance, cash_due, cash_collected)
     VALUES (?, ?, ?, ?, ?, 0)`,
    [session.id, amount, method, fromCents(fromBalanceCents), fromCents(cashDueCents)]
  );

  await conn.query("UPDATE units SET status = 'Available' WHERE id = ?", [session.unit_id]);

  await addLog(conn, {
    ...actor,
    action: "Session Ended",
    module: "Sessions",
    recordRef: session.unit_number,
    description: `Ended session #${session.id} on ${session.unit_number} for ${session.account_number} (${session.full_name}): ${minutes} min, PHP ${amount.toFixed(2)}${
      fromBalanceCents > 0
        ? ` (PHP ${fromCents(fromBalanceCents).toFixed(2)} from balance, PHP ${fromCents(cashDueCents).toFixed(2)} cash due)`
        : ""
    }${via ? ` (${via})` : ""}`
  });

  return {
    id: session.id,
    unit_number: session.unit_number,
    minutes,
    amount,
    payment_id: payment.insertId,
    paid_from_balance: fromCents(fromBalanceCents),
    cash_due: fromCents(cashDueCents),
    balance_after: fromCents(balanceAfterCents)
  };
}

module.exports = { endActiveSession, toCents, fromCents };
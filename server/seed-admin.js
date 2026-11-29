require("dotenv").config();
const bcrypt = require("bcryptjs");
const db = require("./src/config/db");

async function seed() {
  const hash = await bcrypt.hash("admin123", 10);
  await db.query(
    "INSERT INTO users (username, password_hash, role) VALUES (?, ?, 'admin')",
    ["admin", hash]
  );
  console.log("Admin created: admin / admin123");
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
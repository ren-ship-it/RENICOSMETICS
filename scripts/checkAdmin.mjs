import "dotenv/config";
import { createConnection } from "mysql2/promise";
if (!process.env.ADMIN_EMAIL) throw new Error("ADMIN_EMAIL is required");
const conn = await createConnection(process.env.DATABASE_URL);
try { const [rows] = await conn.execute("SELECT id, email, role, loginMethod, mfaEnabled FROM users WHERE email = ?", [process.env.ADMIN_EMAIL]); console.log(rows); }
finally { await conn.end(); }

import db from "./src/db/index.js";
import { sql } from "drizzle-orm";

async function main() {
  try {
    console.log("Migrating Joint Accounts & Audit Trail tables...");

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS joint_account_emails (
        id VARCHAR(36) PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        email TEXT NOT NULL UNIQUE,
        holder_name TEXT NOT NULL,
        email_verified BOOLEAN NOT NULL DEFAULT FALSE,
        verification_token TEXT UNIQUE,
        verification_token_expires_at TIMESTAMP,
        added_by_admin_id TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_joint_account_emails_user_id
      ON joint_account_emails(user_id);
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS session_actors (
        session_token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        actor_email TEXT NOT NULL,
        actor_name TEXT NOT NULL,
        is_joint_holder BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_session_actors_user_id
      ON session_actors(user_id);
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS account_audit_logs (
        id VARCHAR(36) PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
        actor_email TEXT NOT NULL,
        actor_name TEXT NOT NULL,
        is_joint_holder BOOLEAN NOT NULL DEFAULT FALSE,
        action VARCHAR(100) NOT NULL,
        category VARCHAR(50) NOT NULL DEFAULT 'OTHER',
        summary TEXT NOT NULL,
        method VARCHAR(10),
        path TEXT,
        metadata TEXT,
        ip_address TEXT,
        user_agent TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);

    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_account_audit_logs_user_created
      ON account_audit_logs(user_id, created_at DESC);
    `);

    console.log("Joint Accounts & Audit Trail migration completed successfully!");
  } catch (error) {
    console.error("Migration error:", error);
    process.exit(1);
  }
  process.exit(0);
}

main();

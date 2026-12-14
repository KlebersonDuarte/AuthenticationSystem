import { db } from "./database.js";

const TOKEN_TABLES = [
    `CREATE TABLE IF NOT EXISTS email_verification_tokens (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        token_hash CHAR(64) NOT NULL UNIQUE,
        expires_at DATETIME NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id_usuario) ON DELETE CASCADE
    )`,
    `CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        token_hash CHAR(64) NOT NULL UNIQUE,
        expires_at DATETIME NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id_usuario) ON DELETE CASCADE
    )`
];

export async function ensureSchema() {
    const [columns] = await db.query(
        `SELECT COLUMN_NAME FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`
    );

    if (columns.length === 0) {
        throw new Error("The users table does not exist. Create the schema first: mysql -u <user> -p < backend/config/database.sql");
    }

    if (!columns.some((column) => column.COLUMN_NAME === "email_verified")) {
        throw new Error(
            "The users table has no email_verified column (database created before email verification). " +
            "Run backend/config/migrations/001_email_verification.sql"
        );
    }

    if (!columns.some((column) => column.COLUMN_NAME === "token_version")) {
        await db.query("ALTER TABLE users ADD COLUMN token_version INT NOT NULL DEFAULT 0");
    }

    for (const sql of TOKEN_TABLES) {
        await db.query(sql);
    }
}

import { db } from "./database.js";

// Runs at startup. It makes upgrading painless: the token tables that newer versions need are
// created if they are missing (CREATE TABLE IF NOT EXISTS never touches existing data), and a
// database that is too old gets a clear message instead of confusing errors later.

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

    for (const sql of TOKEN_TABLES) {
        await db.query(sql);
    }
}

-- Adds the "forgot password" feature to a database created before it existed.
-- The API also creates this table by itself at startup (config/ensureSchema.js), so running
-- this file by hand is optional. Fresh installs already get it from config/database.sql.
--
--   mysql -u <user> -p AuthenticationSystem < backend/config/migrations/002_password_reset.sql

USE AuthenticationSystem;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id_usuario) ON DELETE CASCADE
);

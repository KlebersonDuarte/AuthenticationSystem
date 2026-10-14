-- Migration for databases created BEFORE email verification existed.
-- Fresh installs do not need it: config/database.sql already has everything.
--
--   mysql -u <user> -p AuthenticationSystem < backend/config/migrations/001_email_verification.sql

USE AuthenticationSystem;

ALTER TABLE users
    ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE AFTER senha_usuario;

-- Accounts that already existed keep working: they are marked as verified.
-- Delete the next line if you want every existing user to verify the email too.
UPDATE users SET email_verified = TRUE;

CREATE TABLE IF NOT EXISTS email_verification_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id_usuario) ON DELETE CASCADE
);

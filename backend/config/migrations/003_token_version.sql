-- Sessions are revoked on password reset by comparing this counter with the one inside the JWT.
-- The backend also adds this column automatically on startup (config/ensureSchema.js).
USE AuthenticationSystem;

ALTER TABLE users ADD COLUMN token_version INT NOT NULL DEFAULT 0;

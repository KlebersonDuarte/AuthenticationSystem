import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config({ quiet: true });

export const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  // mysql2 refuses to fetch MySQL's RSA key over a non-TLS connection unless explicitly allowed.
  // Only enable this on a trusted private network, such as the docker compose network.
  allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === "true",
});
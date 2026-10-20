import dotenv from "dotenv";

dotenv.config();

// The session cookie is "secure" (HTTPS only) by default. Browsers still accept it
// on http://localhost, but not on a plain-HTTP address or in Safari. Set
// COOKIE_SECURE=false only in that situation.
export const cookieSecure = () => process.env.COOKIE_SECURE !== "false";

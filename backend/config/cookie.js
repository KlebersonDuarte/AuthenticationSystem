import dotenv from "dotenv";

dotenv.config({ quiet: true });

export const cookieSecure = () => process.env.COOKIE_SECURE !== "false";

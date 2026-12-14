import { createToken } from "../middleware/authentication.js";
import { cookieSecure } from "../config/cookie.js";

export const startSession = (res, user) => {
    const token = createToken({ id: user.id, name: user.name, email: user.email, tv: user.tokenVersion });

    res.cookie("access_token", token, {
        httpOnly: true,
        secure: cookieSecure(),
        sameSite: "lax",
        maxAge: 60 * 60 * 1000,
        path: "/"
    });
};

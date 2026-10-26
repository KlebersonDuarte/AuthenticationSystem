import mysql from "mysql2/promise";

export async function connectWithRetry(options, timeoutMs = 90_000) {
    const deadline = Date.now() + timeoutMs;

    for (;;) {
        try {
            return await mysql.createConnection(options);
        } catch (error) {
            if (Date.now() > deadline) throw error;
            await new Promise((resolve) => setTimeout(resolve, 1000));
        }
    }
}

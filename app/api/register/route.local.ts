import { randomBytes, scrypt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { validateRegistration } from "../../lib/registration";

const createUsersTable = `
    CREATE TABLE IF NOT EXISTS users (
        userID INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT,
        last_name TEXT,
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        password TEXT NOT NULL,
        phone_number TEXT UNIQUE,
        notification_type TEXT NOT NULL
    );
`;

function initializeUsers(db: DatabaseSync) {
    db.exec("PRAGMA busy_timeout = 5000;");
    db.exec(createUsersTable);

    const phoneRequired = () =>
        db.prepare(`SELECT 1 FROM pragma_table_info('users') WHERE name = 'phone_number' AND "notnull" = 1`).get();
    if (!phoneRequired()) return;

    db.exec("BEGIN IMMEDIATE;");
    try {
        if (phoneRequired()) {
            db.exec(`
                ALTER TABLE users RENAME TO users_previous;
                ${createUsersTable}
                INSERT INTO users (userID, first_name, last_name, email, password, phone_number, notification_type)
                SELECT userID, first_name, last_name, email, password, phone_number, notification_type
                FROM users_previous;

                INSERT INTO sqlite_sequence (name, seq)
                SELECT 'users', seq FROM sqlite_sequence
                WHERE name = 'users_previous' AND NOT EXISTS (
                    SELECT 1 FROM sqlite_sequence WHERE name = 'users'
                );

                UPDATE sqlite_sequence
                SET seq = MAX(seq, COALESCE((SELECT seq FROM sqlite_sequence WHERE name = 'users_previous'), seq))
                WHERE name = 'users';

                DROP TABLE users_previous;
            `);
        }
        db.exec("COMMIT;");
    } catch (error) {
        db.exec("ROLLBACK;");
        throw error;
    }
}

export async function POST(request: Request) {
    const input: unknown = await request.json().catch(() => null);
    const registration = validateRegistration(input);
    if ("invalidFields" in registration) {
        return Response.json({ message: "Check your registration details." }, { status: 400 });
    }

    const { firstName, lastName, email, phone, password } = registration;
    try {
        const path = resolve(process.env.SFIM_USERS_DB || ".sfim-data/users.sqlite");
        mkdirSync(dirname(path), { recursive: true });
        const db = new DatabaseSync(path);
        try {
            initializeUsers(db);

            const duplicate = () =>
                Response.json(
                    { message: "An account already uses this email address or phone number." },
                    { status: 409 }
                );
            const existing = db.prepare("SELECT 1 FROM users WHERE email = ? OR phone_number = ?");
            if (existing.get(email, phone)) return duplicate();

            const salt = randomBytes(16);
            const hash = await new Promise<Buffer>((resolveHash, reject) => {
                scrypt(password, salt, 64, { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 ** 2 }, (error, key) => {
                    if (error) reject(error);
                    else resolveHash(key);
                });
            });
            const storedPassword = `scrypt$131072$8$1$${salt.toString("hex")}$${hash.toString("hex")}`;
            const { changes } = db.prepare(`
                INSERT INTO users (first_name, last_name, email, password, phone_number, notification_type)
                VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING
            `).run(firstName, lastName, email, storedPassword, phone, phone ? "both" : "email");

            if (!changes) return duplicate();
            return Response.json({ message: "Your SFIM account was created." }, { status: 201 });
        } finally {
            db.close();
        }
    } catch (error) {
        console.error("Local registration failed:", error instanceof Error ? error.name : "unknown");
        return Response.json(
            { message: "We could not create your account. Please try again." },
            { status: 500 }
        );
    }
}

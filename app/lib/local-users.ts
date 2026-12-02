import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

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

export function openUsersDatabase() {
    const path = resolve(process.env.SFIM_USERS_DB || ".sfim-data/users.sqlite");
    mkdirSync(dirname(path), { recursive: true });
    const db = new DatabaseSync(path);
    try {
        initializeUsers(db);
        return db;
    } catch (error) {
        db.close();
        throw error;
    }
}

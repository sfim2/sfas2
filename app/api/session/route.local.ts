import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { verifyPassword } from "../../lib/local-password";
import { openUsersDatabase } from "../../lib/local-users";

export const runtime = "nodejs";

const cookieName = "sfim_session";
const sessionLifetime = 60 * 60 * 24 * 7;

function reply(body: object, status = 200) {
    return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function openSessionsDatabase() {
    const db = openUsersDatabase();
    try {
        db.exec(`
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY NOT NULL,
                userID INTEGER NOT NULL REFERENCES users(userID) ON DELETE CASCADE,
                expires_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS sessions_expiration ON sessions(expires_at);
        `);
        return db;
    } catch (error) {
        db.close();
        throw error;
    }
}

function nowInSeconds() {
    return Math.floor(Date.now() / 1000);
}

function digest(token: string) {
    return createHash("sha256").update(token).digest("hex");
}

function requestTokenHash(request: NextRequest) {
    const token = request.cookies.get(cookieName)?.value;
    return token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : null;
}

function setSessionCookie(response: NextResponse, request: NextRequest, token: string, maxAge: number) {
    response.cookies.set(cookieName, token, {
        httpOnly: true,
        secure: request.nextUrl.protocol === "https:",
        sameSite: "lax",
        path: "/",
        maxAge
    });
}

function isSameOrigin(request: NextRequest) {
    const origin = request.headers.get("origin");
    if (!origin) return request.headers.get("sec-fetch-site") !== "cross-site";

    // Next can normalize a loopback request URL to localhost even when the browser uses 127.0.0.1.
    const host = request.headers.get("host") ?? request.nextUrl.host;
    return origin === `${request.nextUrl.protocol}//${host}`;
}

function failure(error: unknown) {
    console.error("Local session request failed:", error instanceof Error ? error.name : "unknown");
    return reply({ message: "We could not access your session. Please try again." }, 500);
}

export function GET(request: NextRequest) {
    const tokenHash = requestTokenHash(request);
    if (!tokenHash) return reply({ signedIn: false });

    try {
        const db = openSessionsDatabase();
        try {
            const session = db.prepare(`
                SELECT 1 FROM sessions JOIN users USING (userID)
                WHERE token_hash = ? AND expires_at > ?
            `).get(tokenHash, nowInSeconds());
            return reply({ signedIn: Boolean(session) });
        } finally {
            db.close();
        }
    } catch (error) {
        return failure(error);
    }
}

export async function POST(request: NextRequest) {
    if (!isSameOrigin(request)) return reply({ message: "Request origin is not allowed." }, 403);
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
        return reply({ message: "Expected JSON credentials." }, 415);
    }

    const input: unknown = await request.json().catch(() => null);
    const { email, password } = (input ?? {}) as { email?: unknown; password?: unknown };
    const address = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!address || address.length > 254 || typeof password !== "string" || !password ||
        password.length > 256 || Array.from(password).length > 128) {
        return reply({ message: "Enter your email address and password." }, 400);
    }

    try {
        const db = openSessionsDatabase();
        try {
            const user = db.prepare("SELECT userID, password FROM users WHERE email = ? COLLATE NOCASE")
                .get(address) as { userID: number; password: string } | undefined;
            const valid = await verifyPassword(password, user?.password);
            if (!valid || !user) return reply({ message: "Email address or password is incorrect." }, 401);

            const token = randomBytes(32).toString("hex");
            const now = nowInSeconds();
            db.exec("BEGIN IMMEDIATE;");
            try {
                db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
                db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(requestTokenHash(request));
                db.prepare("INSERT INTO sessions (token_hash, userID, expires_at) VALUES (?, ?, ?)")
                    .run(digest(token), user.userID, now + sessionLifetime);
                db.exec("COMMIT;");
            } catch (error) {
                db.exec("ROLLBACK;");
                throw error;
            }

            const response = reply({ signedIn: true });
            setSessionCookie(response, request, token, sessionLifetime);
            return response;
        } finally {
            db.close();
        }
    } catch (error) {
        return failure(error);
    }
}

export function DELETE(request: NextRequest) {
    if (!isSameOrigin(request)) return reply({ message: "Request origin is not allowed." }, 403);

    try {
        const tokenHash = requestTokenHash(request);
        if (tokenHash) {
            const db = openSessionsDatabase();
            try {
                db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
            } finally {
                db.close();
            }
        }

        const response = reply({ signedIn: false });
        setSessionCookie(response, request, "", 0);
        return response;
    } catch (error) {
        return failure(error);
    }
}

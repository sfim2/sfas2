import { hashPassword } from "../../lib/local-password";
import { openUsersDatabase } from "../../lib/local-users";
import { validateRegistration } from "../../lib/registration";

export async function POST(request: Request) {
    const input: unknown = await request.json().catch(() => null);
    const registration = validateRegistration(input);
    if ("invalidFields" in registration) {
        return Response.json({ message: "Check your registration details." }, { status: 400 });
    }

    const { firstName, lastName, email, phone, password } = registration;
    try {
        const db = openUsersDatabase();
        try {
            const duplicate = () =>
                Response.json(
                    { message: "An account already uses this email address or phone number." },
                    { status: 409 }
                );
            const existing = db.prepare("SELECT 1 FROM users WHERE email = ? OR phone_number = ?");
            if (existing.get(email, phone)) return duplicate();

            const storedPassword = await hashPassword(password);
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

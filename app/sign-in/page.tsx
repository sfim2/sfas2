"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import styles from "../sign-up/registration.module.css";

const enabled = process.env.NEXT_PUBLIC_SFIM_REGISTRATION === "1";
const signInError = "We could not sign you in. Please try again.";

export default function SignInPage() {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");

    async function signIn(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending) return;

        const form = new FormData(event.currentTarget);
        setError("");
        setPending(true);
        try {
            const response = await fetch("/api/session/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: form.get("email"), password: form.get("password") })
            });

            if (response.ok) {
                window.location.assign("/");
                return;
            }

            const result = await response.json();
            setError(result.message ?? signInError);
        } catch {
            setError(signInError);
        }
        setPending(false);
    }

    return (
        <main className={styles.screen}>
            <section className={styles.panel} aria-labelledby="sign-in-title">
                <h1 id="sign-in-title">Sign In to SFIM</h1>
                {enabled ? (
                    <>
                        <form method="post" onSubmit={signIn}>
                            <p className={styles.subtitle}>Enter your SFIM account credentials.</p>
                            <div className={styles.fields}>
                                <div>
                                    <label className={styles.fieldLabel} htmlFor="sign-in-email">Email address</label>
                                    <input id="sign-in-email" name="email" type="email" autoComplete="username"
                                        required maxLength={254} readOnly={pending} />
                                </div>
                                <div>
                                    <label className={styles.fieldLabel} htmlFor="sign-in-password">Password</label>
                                    <input id="sign-in-password" name="password" type="password"
                                        autoComplete="current-password" required maxLength={256} readOnly={pending} />
                                </div>
                            </div>
                            {error && <p className={styles.error} role="alert">{error}</p>}
                            <div className={styles.reviewActions}>
                                <button className={styles.button} type="submit" disabled={pending}>
                                    {pending ? "Signing in…" : "Sign In"}
                                </button>
                            </div>
                        </form>
                        <p className="mt-3">New to SFIM? <a href="/sign-up/">Sign up</a></p>
                    </>
                ) : (
                    <>
                        <p className={styles.subtitle}>Sign-in is available on the local SFIM website.</p>
                        <a className={styles.button} href="/">Return Home</a>
                    </>
                )}
            </section>
        </main>
    );
}

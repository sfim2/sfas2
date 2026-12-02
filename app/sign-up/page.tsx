"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { emptyRegistration, validateRegistration } from "../lib/registration";
import styles from "./registration.module.css";

export default function SignUpPage() {
    const [form, setForm] = useState(emptyRegistration);
    const [visiblePasswords, setVisiblePasswords] = useState({ password: false, confirmation: false });
    const [step, setStep] = useState<"signup" | "review" | "complete">("signup");
    const [attemptedReview, setAttemptedReview] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [pending, setPending] = useState(false);
    const title = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        if (step !== "signup") title.current?.focus();
    }, [step]);

    const registration = validateRegistration(form);
    const emailInvalid = registration.invalidFields?.includes("email") ?? false;
    const emailError = attemptedReview && emailInvalid ? "Enter a valid email address." : undefined;
    const phoneInvalid = registration.invalidFields?.includes("phone") ?? false;
    const phoneError = attemptedReview && phoneInvalid
        ? "Enter a valid 10-digit U.S. phone number or leave this field blank."
        : undefined;
    const enabled = process.env.NEXT_PUBLIC_SFIM_REGISTRATION === "1";

    function review(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (registration.invalidFields) {
            setAttemptedReview(true);
            event.currentTarget.querySelector<HTMLInputElement>(
                `[name="${registration.invalidFields[0]}"]`
            )?.focus();
            return;
        }
        setForm({
            ...form,
            email: registration.email,
            phone: registration.phone?.slice(2).replace(/^(\d{3})(\d{3})(\d{4})$/, "$1-$2-$3") ?? ""
        });
        setAttemptedReview(false);
        setVisiblePasswords({ password: false, confirmation: false });
        setStep("review");
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (pending) return;
        setNotice("");
        if (emailInvalid || phoneInvalid) {
            setAttemptedReview(true);
            event.currentTarget.querySelector<HTMLInputElement>(emailInvalid ? "#review-email" : "#review-phone")?.focus();
            return;
        }
        setError("");
        setPending(true);
        try {
            const response = await fetch("/api/register/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form)
            });
            const result = await response.json();
            if (!response.ok) {
                setError(result.message);
                return;
            }
            setForm(emptyRegistration);
            setStep("complete");
        } catch {
            setError("We could not create your account. Please try again.");
        } finally {
            setPending(false);
        }
    }

    return (
        <main className={styles.screen}>
            <section className={styles.panel} aria-labelledby="registration-title">
                <h1 id="registration-title" ref={title} tabIndex={-1}>
                    {step === "review" ? <>Verify Your<br />Information</> :
                        step === "complete" ? "Account Created" : "Sign Up with SFIM"}
                </h1>

                {!enabled ? (
                    <>
                        <p className={styles.subtitle}>Registration is available on the local SFIM website.</p>
                        <a className={styles.button} href="/">Return Home</a>
                    </>
                ) : step === "signup" ? (
                    <form onSubmit={review} noValidate>
                        <p className={styles.subtitle}>Sign up to receive alerts!</p>
                        <div className={styles.fields}>
                            {([
                                ["firstName", "text", "given-name", "First name"],
                                ["lastName", "text", "family-name", "Last name"],
                                ["email", "email", "email", "Email address"],
                                ["phone", "tel", "tel", "Phone number (optional)"],
                                ["password", "password", "new-password", "Password"],
                                ["confirmation", "password", "new-password", "Confirm password"]
                            ] as const).map(([key, type, autocomplete, label]) => {
                                const isPassword = key === "password" || key === "confirmation";
                                const visible = isPassword && visiblePasswords[key];
                                const fieldInvalid = attemptedReview && registration.invalidFields?.includes(key);
                                let fieldError: string | undefined;
                                if (fieldInvalid) {
                                    if (isPassword) fieldError = registration.passwordErrors?.[key];
                                    if (key === "email" && form.email.trim()) fieldError = "Enter a valid email address.";
                                    if (key === "phone") fieldError = phoneError;
                                }
                                return (
                                    <div key={key} className={
                                        key === "firstName" || key === "lastName" ? styles.nameField : undefined
                                    }>
                                        <label className={styles.fieldLabel} htmlFor={key}>
                                            {label}{key !== "phone" && <span className={styles.requiredMark} aria-hidden="true"> *</span>}
                                        </label>
                                        <div className={type === "password" ? styles.passwordField : undefined}>
                                            {type === "password" && <span className={styles.lock} aria-hidden="true" />}
                                            <input
                                                id={key}
                                                name={key}
                                                aria-invalid={fieldInvalid}
                                                aria-describedby={fieldError ? `${key}-error` : undefined}
                                                type={visible ? "text" : type}
                                                autoComplete={autocomplete}
                                                value={form[key]}
                                                onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                                                required={key !== "phone"}
                                            />
                                            {isPassword && (
                                                <button
                                                    type="button"
                                                    className={styles.passwordToggle}
                                                    aria-controls={key}
                                                    aria-label={`${visible ? "Hide" : "Show"} ${key === "password" ? "password" : "password confirmation"}`}
                                                    onClick={() => setVisiblePasswords(current => ({
                                                        ...current,
                                                        [key]: !current[key]
                                                    }))}
                                                >
                                                    {visible ? "Hide" : "Show"}
                                                </button>
                                            )}
                                        </div>
                                        {fieldError && <p id={`${key}-error`} className={styles.fieldError} role="alert">{fieldError}</p>}
                                    </div>
                                );
                            })}
                        </div>
                        <div className={styles.actions}>
                            <a className={`${styles.button} ${styles.secondary}`} href="/">Cancel</a>
                            <button className={styles.button} type="submit">Next</button>
                        </div>
                        <p className="mt-3">Already have an account? <a href="/sign-in/">Sign in</a></p>
                    </form>
                ) : step === "review" ? (
                    <form onSubmit={submit} noValidate>
                        <div className={styles.reviewFields}>
                            <label htmlFor="review-email">Email address</label>
                            <div>
                                <input id="review-email" type="email" autoComplete="email" required
                                    value={form.email}
                                    disabled={pending}
                                    aria-invalid={Boolean(emailError)}
                                    aria-describedby={emailError ? "review-email-error" : undefined}
                                    onChange={(event) => {
                                        setForm({ ...form, email: event.target.value });
                                        setError("");
                                        setNotice("");
                                    }} />
                                <button className={styles.button} type="button" disabled={pending}
                                    onClick={() => {
                                        if (emailInvalid) {
                                            setAttemptedReview(true);
                                            setNotice("");
                                            document.getElementById("review-email")?.focus();
                                            return;
                                        }
                                        setNotice("Email verification is unavailable in local mode.");
                                    }}>Verify</button>
                            </div>
                            {emailError && <p id="review-email-error" className={styles.fieldError} role="alert">{emailError}</p>}
                            <label htmlFor="review-phone">Phone number (optional)</label>
                            <div>
                                <input id="review-phone" type="tel" autoComplete="tel"
                                    value={form.phone}
                                    disabled={pending}
                                    aria-invalid={Boolean(phoneError)}
                                    aria-describedby={phoneError ? "review-phone-error" : undefined}
                                    onChange={(event) => {
                                        setForm({ ...form, phone: event.target.value });
                                        setError("");
                                        setNotice("");
                                    }} />
                                <button className={styles.button} type="button" disabled={pending || !form.phone.trim()}
                                    onClick={() => {
                                        if (phoneInvalid) setAttemptedReview(true);
                                        setNotice(phoneInvalid ? "" : "SMS verification is unavailable in local mode.");
                                        if (phoneInvalid) document.getElementById("review-phone")?.focus();
                                    }}>Verify</button>
                            </div>
                            {phoneError && <p id="review-phone-error" className={styles.fieldError} role="alert">{phoneError}</p>}
                        </div>
                        <p className={styles.notice} role="status">{notice}</p>
                        {error && <p className={styles.error} role="alert">{error}</p>}
                        <div className={styles.reviewActions}>
                            <button className={styles.button} type="submit" disabled={pending}>
                                {pending ? "Submitting…" : "Submit"}
                            </button>
                            <button className={styles.edit} type="button" disabled={pending} onClick={() => {
                                setError("");
                                setNotice("");
                                setAttemptedReview(false);
                                setStep("signup");
                            }}>Edit information</button>
                        </div>
                    </form>
                ) : (
                    <>
                        <p className={styles.subtitle} role="status">Your SFIM account was created.</p>
                        <div className={styles.actions}>
                            <a className={`${styles.button} ${styles.secondary}`} href="/">Return Home</a>
                            <a className={styles.button} href="/sign-in/">Sign In</a>
                        </div>
                    </>
                )}
            </section>
        </main>
    );
}

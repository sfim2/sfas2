export const emptyRegistration = {
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirmation: ""
};

export type RegistrationField = keyof typeof emptyRegistration;

export function validateRegistration(input: unknown) {
    const data = { ...emptyRegistration };
    if (input && typeof input === "object") {
        for (const key of Object.keys(data) as RegistrationField[]) {
            const value = (input as Record<string, unknown>)[key];
            if (typeof value === "string") data[key] = value;
        }
    }

    const firstName = data.firstName.trim();
    const lastName = data.lastName.trim();
    const email = data.email.trim().toLowerCase();
    const phone = data.phone.trim();
    const digits = phone.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");

    const invalidFields: RegistrationField[] = [];
    if (!firstName) invalidFields.push("firstName");
    if (!lastName) invalidFields.push("lastName");
    if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
        invalidFields.push("email");
    }
    if (phone && !/^(?:(?:\+1|1)[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4}$/.test(phone)) {
        invalidFields.push("phone");
    }
    const passwordErrors: Partial<Record<"password" | "confirmation", string>> = {};
    const passwordLength = Array.from(data.password).length;
    if (!data.password) passwordErrors.password = "Enter a password.";
    else if (!data.password.trim()) passwordErrors.password = "Your password cannot contain only spaces.";
    else if (passwordLength < 8) passwordErrors.password = "Use at least 8 characters.";
    else if (passwordLength > 128) passwordErrors.password = "Use no more than 128 characters.";

    if (!data.confirmation) passwordErrors.confirmation = "Confirm your password.";
    else if (data.password !== data.confirmation) passwordErrors.confirmation = "Your passwords do not match.";

    if (passwordErrors.password) invalidFields.push("password");
    if (passwordErrors.confirmation) invalidFields.push("confirmation");
    if (invalidFields.length) return { invalidFields, passwordErrors } as const;
    return { firstName, lastName, email, phone: phone ? "+1" + digits : null, password: data.password } as const;
}

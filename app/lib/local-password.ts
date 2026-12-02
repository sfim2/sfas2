import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const cost = 131072;
const blockSize = 8;
const parallelization = 1;
const scheme = `scrypt$${cost}$${blockSize}$${parallelization}`;
const storedFormat = /^scrypt\$131072\$8\$1\$([a-f0-9]{32})\$([a-f0-9]{128})$/;

function deriveKey(password: string, salt: Buffer) {
    return new Promise<Buffer>((resolve, reject) => {
        scrypt(password, salt, 64, { N: cost, r: blockSize, p: parallelization, maxmem: 256 * 1024 ** 2 }, (error, key) => {
            if (error) reject(error);
            else resolve(key);
        });
    });
}

export async function hashPassword(password: string) {
    const salt = randomBytes(16);
    const key = await deriveKey(password, salt);
    return `${scheme}$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, storedPassword: string | undefined) {
    const stored = storedPassword?.match(storedFormat);
    // Run the same scrypt work for an unknown account as for a registered account.
    const salt = stored ? Buffer.from(stored[1], "hex") : Buffer.alloc(16);
    const expected = stored ? Buffer.from(stored[2], "hex") : Buffer.alloc(64);
    const key = await deriveKey(password, salt);
    return timingSafeEqual(key, expected) && Boolean(stored);
}

/**
 * Identity Export/Import — Password-encrypted identity transfer
 *
 * Uses Web Crypto API:
 *   PBKDF2 (600k iterations, SHA-256) for AES-256-GCM
 */

const PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const ENVELOPE_VERSION = 3;

interface EncryptedEnvelope {
    v: 2 | typeof ENVELOPE_VERSION;
    s: string;       // salt (base64)
    iv: string;      // iv (base64)
    ct: string;      // ciphertext (base64)
}

// ─── Helpers ───

function toBase64(buf: ArrayBuffer): string {
    const bytes = new Uint8Array(buf);
    const chunks: string[] = [];
    for (let offset = 0; offset < bytes.length; offset += 32768) {
        chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 32768)));
    }
    return btoa(chunks.join(''));
}

function fromBase64(b64: string): ArrayBuffer {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
}

async function deriveKey(password: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
        'raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'],
    );
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
    );
}

// ─── Export ───

export async function encryptIdentity(identityJson: string, password: string): Promise<string> {
    if (password.length < 12) throw new Error('PASSWORD_TOO_SHORT');
    const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const key = await deriveKey(password, salt);

    const enc = new TextEncoder();
    const ciphertext = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode('fair-money:identity-backup:3') },
        key,
        enc.encode(identityJson),
    );

    const envelope: EncryptedEnvelope = {
        v: ENVELOPE_VERSION,
        s: toBase64(salt.buffer),
        iv: toBase64(iv.buffer),
        ct: toBase64(ciphertext),
    };

    return JSON.stringify(envelope, null, 2);
}

// ─── Import ───

export async function decryptIdentity(fileContent: string, password: string): Promise<string> {
    let envelope: EncryptedEnvelope;
    try {
        envelope = JSON.parse(fileContent) as EncryptedEnvelope;
    } catch {
        throw new Error('INVALID_FILE');
    }

    if ((envelope?.v !== ENVELOPE_VERSION && envelope?.v !== 2) || typeof envelope.s !== 'string'
        || typeof envelope.iv !== 'string' || typeof envelope.ct !== 'string') {
        throw new Error('INVALID_FILE');
    }

    let salt, iv, ciphertext;
    try {
        salt = new Uint8Array(fromBase64(envelope.s));
        iv = new Uint8Array(fromBase64(envelope.iv));
        ciphertext = fromBase64(envelope.ct);
    } catch {
        throw new Error('INVALID_FILE');
    }
    if (salt.byteLength !== SALT_BYTES || iv.byteLength !== IV_BYTES || ciphertext.byteLength < 16) {
        throw new Error('INVALID_FILE');
    }

    const key = await deriveKey(password, salt, envelope.v === 2 ? 100_000 : PBKDF2_ITERATIONS);

    try {
        const plaintext = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv, ...(envelope.v === 3 ? { additionalData: new TextEncoder().encode('fair-money:identity-backup:3') } : {}) },
            key,
            ciphertext,
        );
        return new TextDecoder().decode(plaintext);
    } catch {
        throw new Error('WRONG_PASSWORD');
    }
}

export function identityImportErrorKey(error: unknown): 'wrongPassword' | 'accessOnlyBackup' | 'importError' {
    if (error instanceof Error) {
        if (error.message === 'WRONG_PASSWORD') return 'wrongPassword';
        if (error.message === 'ACCESS_ONLY_TRANSFER') return 'accessOnlyBackup';
    }
    return 'importError';
}

export function readFileAsText(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsText(file);
    });
}

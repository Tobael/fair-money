// =============================================================================
// SplitLedger — Cryptographic Service
// =============================================================================
//
// Signing and hashing through the Noble cryptographic libraries.
// No platform storage or network I/O — suitable for all platforms.
//

import { etc, getPublicKey, sign as ed25519Sign, verify as ed25519Verify } from '@noble/ed25519';
import { sha512, sha256 } from '@noble/hashes/sha2';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import canonicalizeJson from 'canonicalize';
import { decodeBase64Url, encodeBase64Url } from './encoding.js';
import { z } from 'zod';

import type {
    SigningKeyPair,
    Hash,
    PublicKey,
    SecretKey,
    Signature,
    SigningSuite,
} from './types.js';

// @noble/ed25519 v2 requires setting the sha512 hash function
etc.sha512Sync = (...m: Uint8Array[]) => {
    const h = sha512.create();
    for (const msg of m) h.update(msg);
    return h.digest();
};

// =============================================================================
// Key Generation
// =============================================================================

const ML_DSA_PREFIX = 'ml-dsa-65:';
const edPublicKey = z.string().length(64).regex(/^[0-9a-f]{64}$/);

function mlDsaEncoding(length: number) {
    const characters = Math.ceil(length * 4 / 3);
    // The final character must have zero unused bits in unpadded base64url.
    const tail = ['[A-Za-z0-9_-]', '[AQgw]', '[AEIMQUYcgkosw048]'][length % 3];
    return z.string().length(ML_DSA_PREFIX.length + characters)
        .regex(new RegExp(`^${ML_DSA_PREFIX}[A-Za-z0-9_-]{${characters - 1}}${tail}$`));
}

export const signingPublicKeySchema = z.union([edPublicKey, mlDsaEncoding(1952)]);
export const signingSecretKeySchema = z.union([edPublicKey, mlDsaEncoding(32)]);
export const signingSignatureSchema = z.union([z.string().length(128).regex(/^[0-9a-f]{128}$/), mlDsaEncoding(3309)]);

/** An untagged key is the historical Ed25519 encoding. Tagged keys select exactly one suite. */
export function signingSuiteForKey(key: string): SigningSuite {
    if (key.startsWith(ML_DSA_PREFIX)) return 'ml-dsa-65';
    if (/^(?:[0-9a-f]{64}|[0-9a-f]{128})$/.test(key)) return 'ed25519';
    throw new Error('Unsupported signing key encoding');
}

/** Generate a signing key pair with platform cryptographic randomness. */
export function generateKeyPair(suite: SigningSuite): SigningKeyPair {
    const secretKeyBytes = etc.randomBytes(32);
    if (suite === 'ml-dsa-65') {
        const { publicKey, secretKey } = ml_dsa65.keygen(secretKeyBytes);
        try {
            return {
                publicKey: (ML_DSA_PREFIX + encodeBase64Url(publicKey)) as PublicKey,
                secretKey: (ML_DSA_PREFIX + encodeBase64Url(secretKeyBytes)) as SecretKey,
            };
        } finally {
            secretKey.fill(0);
            secretKeyBytes.fill(0);
        }
    }
    if (suite !== 'ed25519') throw new Error('Unsupported signing suite');
    const publicKeyBytes = getPublicKey(secretKeyBytes);
    return {
        publicKey: bytesToHex(publicKeyBytes) as PublicKey,
        secretKey: bytesToHex(secretKeyBytes) as SecretKey,
    };
}

/** Check persisted key material by deriving its public key. */
export function signingKeyPairMatches(pair: SigningKeyPair): boolean {
    try {
        signingPublicKeySchema.parse(pair.publicKey);
        signingSecretKeySchema.parse(pair.secretKey);
        if (signingSuiteForKey(pair.publicKey) !== signingSuiteForKey(pair.secretKey)) return false;
        if (signingSuiteForKey(pair.publicKey) === 'ed25519') {
            return bytesToHex(getPublicKey(hexToBytes(pair.secretKey))) === pair.publicKey;
        }
        const seed = decodeBase64Url(pair.secretKey.slice(ML_DSA_PREFIX.length));
        const derived = ml_dsa65.keygen(seed);
        try {
            return ML_DSA_PREFIX + encodeBase64Url(derived.publicKey) === pair.publicKey;
        } finally {
            seed.fill(0);
            derived.secretKey.fill(0);
        }
    } catch { return false; }
}

/** Generate cryptographically secure random bytes on every supported host. */
export function generateRandomBytes(length: number): Uint8Array {
    return etc.randomBytes(length);
}

// =============================================================================
// Signing & Verification
// =============================================================================

/** Sign using the exact suite encoded in the secret key. */
export function sign(message: Uint8Array, secretKey: SecretKey): Signature {
    signingSecretKeySchema.parse(secretKey);
    if (signingSuiteForKey(secretKey) === 'ml-dsa-65') {
        const seed = decodeBase64Url(secretKey.slice(ML_DSA_PREFIX.length));
        const pair = ml_dsa65.keygen(seed);
        try {
            return (ML_DSA_PREFIX + encodeBase64Url(ml_dsa65.sign(message, pair.secretKey))) as Signature;
        } finally {
            seed.fill(0);
            pair.secretKey.fill(0);
        }
    }
    const sigBytes = ed25519Sign(message, hexToBytes(secretKey));
    return bytesToHex(sigBytes) as Signature;
}

// Projections repeatedly verify immutable retained histories. Cache only successful
// ML-DSA verifications using a bounded SHA-512 fingerprint of all three inputs;
// neither plaintext messages nor key material is retained by the cache.
const verifiedSignatures = new Set<string>();
const MAX_VERIFIED_SIGNATURES = 2048;

/** Verify a signature with its explicitly selected key suite. */
export function verify(
    message: Uint8Array,
    signature: Signature,
    publicKey: PublicKey,
): boolean {
    try {
        signingPublicKeySchema.parse(publicKey);
        signingSignatureSchema.parse(signature);
        if (signingSuiteForKey(publicKey) !== signingSuiteForKey(signature)) return false;
        if (signingSuiteForKey(publicKey) === 'ml-dsa-65') {
            const fingerprint = bytesToHex(sha512.create()
                .update(new TextEncoder().encode(JSON.stringify([publicKey, signature])))
                .update(message).digest());
            if (verifiedSignatures.has(fingerprint)) return true;
            const valid = ml_dsa65.verify(
                decodeBase64Url(signature.slice(ML_DSA_PREFIX.length)),
                message,
                decodeBase64Url(publicKey.slice(ML_DSA_PREFIX.length)),
            );
            if (valid) {
                if (verifiedSignatures.size >= MAX_VERIFIED_SIGNATURES) {
                    verifiedSignatures.delete(verifiedSignatures.values().next().value!);
                }
                verifiedSignatures.add(fingerprint);
            }
            return valid;
        }
        return ed25519Verify(hexToBytes(signature), message, hexToBytes(publicKey));
    } catch {
        return false;
    }
}

// =============================================================================
// Hashing
// =============================================================================

/**
 * SHA-256 hash, returned as hex-encoded Hash.
 */
export function hash(data: Uint8Array): Hash {
    return bytesToHex(sha256(data)) as Hash;
}

// =============================================================================
// Canonical Serialization
// =============================================================================

/**
 * Deterministic JSON serialization (RFC 8785 — JCS).
 * Returns UTF-8 bytes suitable for hashing or signing.
 */
export function canonicalize(obj: unknown): Uint8Array {
    const json = canonicalizeJson(obj);
    if (json === undefined) {
        throw new Error('Cannot canonicalize undefined');
    }
    return new TextEncoder().encode(json);
}

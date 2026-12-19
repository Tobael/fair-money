import { generateKeyPair, signingKeyPairMatches, signingPublicKeySchema, signingSecretKeySchema } from './crypto.js';
import { z } from 'zod';
import type { DeviceIdentity, SigningKeyPair, RootIdentity, SigningSuite } from './types.js';

export function createRootIdentity(displayName: string): RootIdentity {
    return { rootKeyPair: generateKeyPair('ml-dsa-65'), displayName, createdAt: Date.now() };
}

export function createDeviceIdentity(rootKeyPair: SigningKeyPair, deviceName: string, suite: SigningSuite = 'ml-dsa-65'): DeviceIdentity {
    const deviceKeyPair = generateKeyPair(suite);
    return {
        deviceKeyPair,
        rootPublicKey: rootKeyPair.publicKey,
        deviceName,
    };
}

export const identityKeyPairSchema = z.object({ publicKey: signingPublicKeySchema, secretKey: signingSecretKeySchema }).strict().superRefine((value, context) => {
    if (!signingKeyPairMatches(value as SigningKeyPair)) {
        context.addIssue({ code: z.ZodIssueCode.custom, message: 'Identity key pair does not match' });
    }
});
export const rootIdentitySchema = z.object({
    rootKeyPair: identityKeyPairSchema,
    displayName: z.string().trim().min(1).max(100),
    createdAt: z.number().int().positive().safe(),
}).strict();
export const deviceIdentitySchema = z.object({
    deviceKeyPair: identityKeyPairSchema,
    rootPublicKey: signingPublicKeySchema,
    deviceName: z.string().trim().min(1).max(100),
}).strict();

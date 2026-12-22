export type {
    DeviceIdentity,
    SigningKeyPair,
    SigningSuite,
    GroupId,
    Hash,
    PublicKey,
    RootIdentity,
    SecretKey,
    Signature,
} from "./types.js";

export {
    canonicalize,
    generateKeyPair,
    generateRandomBytes,
    hash,
    sign,
    signingSuiteForKey,
    verify,
} from "./crypto.js";

export { createDeviceIdentity, createRootIdentity, ensureDeviceKeyAgreement, deviceKeyAgreementPublicKey, identityKeyPairSchema, rootIdentitySchema, deviceIdentitySchema } from './identity.js';
export { computeSettlements, hasOpenBalance, type Settlement } from "./balance.js";
export {
    deriveGroupKey,
    encryptForRelay,
    decryptFromRelay,
    createRecordCipher,
    RelayTransport,
} from "./sync/index.js";
export type {
    Transport,
    TransportEntry,
    OnEntryHandler,
    OnConnectionStateHandler,
    RelayTransportOptions,
} from "./sync/index.js";
export * from "./protocol-v2/index.js";
export { exchangeEncryptedSet, createRelayForAccess } from './sync/encrypted-set.js';

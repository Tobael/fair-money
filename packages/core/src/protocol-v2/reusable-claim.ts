import { canonicalize, generateKeyPair, sign, signingKeyPairMatches, verify } from '../crypto.js';
import type { PublicKey, SecretKey, Signature } from '../types.js';

const PROOF_KEY_PREFIX = 'ml-dsa-65:';

interface ReusableClaimBindingV2 {
    groupId: string;
    issueOperationId: string;
    capabilityId: string;
    participantId: string;
    claimantRootPublicKey: string;
}

/** A dedicated capability signing seed stays in the encrypted invitation. */
export function generateReusableClaimKeyV2(): { claimSecret: string; proofPublicKey: string } {
    const key = generateKeyPair('ml-dsa-65');
    return { claimSecret: key.secretKey.slice(PROOF_KEY_PREFIX.length), proofPublicKey: key.publicKey };
}

/** Bind a proof to its exact signed issue, group, participant and claimant. */
export function reusableClaimProofMessageV2(binding: ReusableClaimBindingV2): Uint8Array {
    return canonicalize({ domain: 'fair-money:v2:reusable-claim:ml-dsa-65:1', ...binding });
}

export function reusableClaimSeedMatchesKeyV2(seed: string, publicKey: string): boolean {
    return signingKeyPairMatches({ publicKey: publicKey as PublicKey, secretKey: (PROOF_KEY_PREFIX + seed) as SecretKey });
}

export function signReusableClaimProofV2(binding: ReusableClaimBindingV2, seed: string): Signature {
    return sign(reusableClaimProofMessageV2(binding), (PROOF_KEY_PREFIX + seed) as SecretKey);
}

export function verifyReusableClaimProofV2(binding: ReusableClaimBindingV2, proof: string, publicKey: string): boolean {
    return verify(reusableClaimProofMessageV2(binding), proof as Signature, publicKey as PublicKey);
}

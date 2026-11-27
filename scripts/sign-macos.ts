import { sign as signApplication, type SignOptions } from "@electron/osx-sign";

export default async function sign(options: SignOptions): Promise<void> {
  // T4: the identity name can be ambiguous in the keychain (a revoked twin); pin the SHA-1 hash.
  const pinned = process.env.T4_MAC_SIGN_IDENTITY?.trim();
  await signApplication({
    ...options,
    ...(pinned ? { identity: pinned } : {}),
    batchCodesignCalls: true,
  });
}

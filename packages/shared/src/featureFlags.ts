import {
  DEFAULT_FEATURE_PROFILE,
  FEATURE_FLAGS,
  FEATURE_PROFILES,
  type FeatureFlagId,
  type ResolvedFeatures,
} from "@t3tools/contracts";

type FeatureResolution =
  | { readonly ok: true; readonly features: ResolvedFeatures }
  | { readonly ok: false; readonly message: string };

const isFeatureFlagId = (value: string): value is FeatureFlagId =>
  Object.hasOwn(FEATURE_FLAGS, value);

/**
 * Resolves a profile name plus an override list (`-panel.diff,+panel.terminal`) to the flags that
 * are off. Unknown names fail instead of being skipped: a restriction that silently does not apply
 * would look configured without being configured.
 */
export function resolveFeatures(input: {
  readonly profile?: string | undefined;
  readonly overrides?: string | undefined;
}): FeatureResolution {
  const profile = input.profile?.trim() || DEFAULT_FEATURE_PROFILE;
  if (!Object.hasOwn(FEATURE_PROFILES, profile)) {
    return {
      ok: false,
      message: `Unknown feature profile "${profile}". Known: ${Object.keys(FEATURE_PROFILES).join(", ")}.`,
    };
  }
  const disabled = new Set<string>(FEATURE_PROFILES[profile as keyof typeof FEATURE_PROFILES].off);
  for (const token of (input.overrides ?? "").split(",")) {
    const entry = token.trim();
    if (entry === "") continue;
    const sign = entry[0];
    const id = sign === "+" || sign === "-" ? entry.slice(1) : entry;
    if (!isFeatureFlagId(id)) return { ok: false, message: `Unknown feature flag "${id}".` };
    if (sign === "-") disabled.add(id);
    else disabled.delete(id);
  }
  return { ok: true, features: { profile, disabled: [...disabled].sort() } };
}

/** Whether `flag` is on. Without a server-provided `features` (upstream servers), everything is. */
export function isFeatureEnabled(
  features: ResolvedFeatures | undefined,
  flag: FeatureFlagId,
): boolean {
  return features === undefined || !features.disabled.includes(flag);
}

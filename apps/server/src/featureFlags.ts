import { FEATURE_FLAGS, type ProviderDriverKind, type ResolvedFeatures } from "@t3tools/contracts";
import { isFeatureEnabled, resolveFeatures } from "@t3tools/shared/featureFlags";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

/**
 * t4 fork: the feature profile this server runs, from `T3CODE_FEATURE_PROFILE` and
 * `T3CODE_FEATURES` (`-panel.diff,+panel.terminal`). Undefined when neither is set, which is
 * upstream behavior. An unknown profile or flag is a defect: it must not look applied.
 */
export const loadResolvedFeatures: Effect.Effect<ResolvedFeatures | undefined> = Effect.gen(
  function* () {
    const profile = Option.getOrUndefined(
      yield* Config.String("T3CODE_FEATURE_PROFILE").pipe(Config.option),
    );
    const overrides = Option.getOrUndefined(
      yield* Config.String("T3CODE_FEATURES").pipe(Config.option),
    );
    if (profile === undefined && overrides === undefined) return undefined;
    const result = resolveFeatures({ profile, overrides });
    return result.ok ? result.features : yield* Effect.die(new Error(result.message));
  },
).pipe(Effect.orDie);

/**
 * Why the feature profile keeps `driver` from running, or undefined. Same shape as the managed
 * policy's `disallowedDriverReason`, so the registry lists the driver as unavailable.
 */
export const disabledProviderReason = (
  features: ResolvedFeatures | undefined,
  driver: ProviderDriverKind,
): string | undefined => {
  const flag = `provider.${driver}`;
  if (features === undefined || !Object.hasOwn(FEATURE_FLAGS, flag)) return undefined;
  const id = flag as keyof typeof FEATURE_FLAGS;
  return isFeatureEnabled(features, id)
    ? undefined
    : `${FEATURE_FLAGS[id].description} is turned off by this server's "${features.profile}" feature profile.`;
};

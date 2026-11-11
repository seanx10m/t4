import type { EnvironmentId, FeatureFlagId } from "@t3tools/contracts";
import { isFeatureEnabled } from "@t3tools/shared/featureFlags";

import { useServerConfigs } from "./entities";
import { usePrimaryEnvironmentId } from "./environments";

/** t4 fork: whether `flag` is on for an environment. See docs/t4/feature-flags.md. */
export function useFeature(
  flag: FeatureFlagId,
  environmentId?: EnvironmentId | null | undefined,
): boolean {
  const serverConfigs = useServerConfigs();
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  const id = environmentId === undefined ? primaryEnvironmentId : environmentId;
  return isFeatureEnabled(id == null ? undefined : serverConfigs.get(id)?.features, flag);
}

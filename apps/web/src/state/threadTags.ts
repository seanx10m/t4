import type { EnvironmentId, ThreadTagDefinition } from "@t3tools/contracts";
import { enabledThreadTagCatalog } from "@t3tools/client-runtime/state/thread-tags";

import { appAtomRegistry } from "../rpc/atomRegistry";
import { useServerConfigs } from "./entities";
import { environmentServerConfigsAtom } from "./server";

/** Environments with thread tags on, by the catalog each one defines. */
export function useThreadTagCatalogs(): ReadonlyMap<
  EnvironmentId,
  ReadonlyArray<ThreadTagDefinition>
> {
  const configs = useServerConfigs();
  const catalogs = new Map<EnvironmentId, ReadonlyArray<ThreadTagDefinition>>();
  for (const [environmentId, config] of configs) {
    const catalog = enabledThreadTagCatalog(config.settings);
    if (catalog !== null) catalogs.set(environmentId, catalog);
  }
  return catalogs;
}

/** The environment's catalog while thread tags are on there, else null. */
export function useThreadTagCatalog(
  environmentId: EnvironmentId | null,
): ReadonlyArray<ThreadTagDefinition> | null {
  const configs = useServerConfigs();
  return environmentId === null
    ? null
    : enabledThreadTagCatalog(configs.get(environmentId)?.settings);
}

/** Reads the catalog outside React, for menus that build their items on demand. */
export function readThreadTagCatalog(
  environmentId: EnvironmentId,
): ReadonlyArray<ThreadTagDefinition> | null {
  return enabledThreadTagCatalog(
    appAtomRegistry.get(environmentServerConfigsAtom).get(environmentId)?.settings,
  );
}

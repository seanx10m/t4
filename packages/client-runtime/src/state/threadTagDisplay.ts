import type { ServerSettings, ThreadTagColor, ThreadTagDefinition } from "@t3tools/contracts";

/** A tag as shown on a thread. A null color marks a tag outside the catalog, drawn as a plain gray chip. */
export interface ThreadTagChip {
  readonly name: string;
  readonly color: ThreadTagColor | null;
}

/** Chips a row shows before it folds the rest into a "+N" count. */
export const THREAD_TAG_CHIP_LIMIT = 2;

/**
 * The environment's catalog while thread tags are on there, or null while they are off. Null is
 * the one answer that hides every tag surface, so clients ask here instead of reading both keys.
 */
export function enabledThreadTagCatalog(
  settings: Pick<ServerSettings, "threadTagsEnabled" | "threadTagCatalog"> | null | undefined,
): ReadonlyArray<ThreadTagDefinition> | null {
  return settings?.threadTagsEnabled === true ? settings.threadTagCatalog : null;
}

/** The thread's tags, catalog tags first in catalog order so rows line up, then the rest as they were added. */
export function resolveThreadTagChips(
  tags: ReadonlyArray<string> | undefined,
  catalog: ReadonlyArray<ThreadTagDefinition>,
): ReadonlyArray<ThreadTagChip> {
  if (tags === undefined || tags.length === 0) return NO_CHIPS;
  const held = new Set(tags);
  const inCatalog = catalog.filter((definition) => held.has(definition.name));
  const known = new Set(inCatalog.map((definition) => definition.name));
  return [
    ...inCatalog.map((definition) => ({ name: definition.name, color: definition.color })),
    ...[...held].filter((tag) => !known.has(tag)).map((name) => ({ name, color: null })),
  ];
}

const NO_CHIPS: ReadonlyArray<ThreadTagChip> = [];

export function splitThreadTagChips(
  chips: ReadonlyArray<ThreadTagChip>,
  limit: number = THREAD_TAG_CHIP_LIMIT,
): { readonly shown: ReadonlyArray<ThreadTagChip>; readonly hidden: ReadonlyArray<ThreadTagChip> } {
  return { shown: chips.slice(0, limit), hidden: chips.slice(limit) };
}

/** A thread matches when it carries any selected tag. An empty selection matches every thread. */
export function threadMatchesTagFilter(
  tags: ReadonlyArray<string> | undefined,
  selected: ReadonlyArray<string>,
): boolean {
  if (selected.length === 0) return true;
  return tags !== undefined && selected.some((tag) => tags.includes(tag));
}

/**
 * The tags the sidebar filter offers: every catalog tag in the order each catalog lists it, then
 * tags that only threads carry, alphabetically. A tag two environments color differently keeps
 * the first color.
 */
export function threadTagFilterOptions(input: {
  readonly catalogs: ReadonlyArray<ReadonlyArray<ThreadTagDefinition>>;
  readonly threadTags: ReadonlyArray<ReadonlyArray<string> | undefined>;
}): ReadonlyArray<ThreadTagChip> {
  const options = new Map<string, ThreadTagChip>();
  for (const catalog of input.catalogs) {
    for (const definition of catalog) {
      if (!options.has(definition.name)) {
        options.set(definition.name, { name: definition.name, color: definition.color });
      }
    }
  }
  const uncataloged = new Set<string>();
  for (const tags of input.threadTags) {
    for (const tag of tags ?? []) {
      if (!options.has(tag)) uncataloged.add(tag);
    }
  }
  return [
    ...options.values(),
    ...[...uncataloged]
      .sort((left, right) => left.localeCompare(right))
      .map((name) => ({ name, color: null })),
  ];
}

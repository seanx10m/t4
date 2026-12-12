import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SchemaTransformation from "effect/SchemaTransformation";

import { TrimmedNonEmptyString } from "./baseSchemas.ts";

/** Tags match by exact spelling and case after trimming. */
export const ThreadTag = TrimmedNonEmptyString.check(
  Schema.isMaxLength(64),
  Schema.makeFilter((value) =>
    /[\p{Cc}]/u.test(value) ? "A thread tag must be a single line of text." : true,
  ),
);
export type ThreadTag = typeof ThreadTag.Type;

/** Tags read back from storage or a peer. Lenient so a later tag rule never fails a whole thread. */
export const StoredThreadTags = Schema.Array(Schema.String).pipe(
  Schema.catchDecoding(() => Effect.succeedSome([])),
);

/** Named colors rather than hex, so every tag stays legible in light and dark themes. */
export const THREAD_TAG_COLORS = [
  "gray",
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "violet",
  "pink",
] as const;
export const ThreadTagColor = Schema.Literals(THREAD_TAG_COLORS);
export type ThreadTagColor = typeof ThreadTagColor.Type;

export const MAX_THREAD_TAG_CATALOG_SIZE = 64;

/** One tag the user defined. Threads carry only the name, so the color is looked up. */
export const ThreadTagDefinition = Schema.Struct({
  name: ThreadTag,
  color: ThreadTagColor,
});
export type ThreadTagDefinition = typeof ThreadTagDefinition.Type;

/** A catalog sent to the server. A repeated name is the editor's mistake, so reject it up front. */
export const ThreadTagCatalog = Schema.Array(ThreadTagDefinition).check(
  Schema.isMaxLength(MAX_THREAD_TAG_CATALOG_SIZE),
  Schema.makeFilter((catalog) =>
    new Set(catalog.map((definition) => definition.name)).size === catalog.length
      ? true
      : "A thread tag can be defined once.",
  ),
);

const decodeThreadTagDefinition = Schema.decodeUnknownOption(ThreadTagDefinition);

/** Keeps the valid entries in order. A bad entry, a repeated name or an overflow drops alone. */
function readThreadTagCatalog(value: unknown): ReadonlyArray<ThreadTagDefinition> {
  if (!Array.isArray(value)) return [];
  const names = new Set<string>();
  const catalog: Array<ThreadTagDefinition> = [];
  for (const candidate of value) {
    const definition = decodeThreadTagDefinition(candidate);
    if (Option.isNone(definition) || names.has(definition.value.name)) continue;
    names.add(definition.value.name);
    catalog.push(definition.value);
    if (catalog.length === MAX_THREAD_TAG_CATALOG_SIZE) break;
  }
  return catalog;
}

/** The catalog as stored in settings. A hand edit that breaks one entry cannot reset the rest. */
export const StoredThreadTagCatalog = Schema.Unknown.pipe(
  Schema.decodeTo(
    Schema.Array(ThreadTagDefinition),
    SchemaTransformation.transform<ReadonlyArray<ThreadTagDefinition>, unknown>({
      decode: readThreadTagCatalog,
      encode: (catalog) => catalog,
    }),
  ),
);

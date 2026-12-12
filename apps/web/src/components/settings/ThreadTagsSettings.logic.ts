import {
  MAX_THREAD_TAG_CATALOG_SIZE,
  ThreadTag,
  type ThreadTagColor,
  type ThreadTagDefinition,
} from "@t3tools/contracts";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const decodeThreadTag = Schema.decodeUnknownOption(ThreadTag);

/** New tags take these colors in turn, so the first few look distinct without a choice. */
const NEW_TAG_COLOR_ORDER: ReadonlyArray<ThreadTagColor> = [
  "blue",
  "violet",
  "orange",
  "green",
  "pink",
  "teal",
  "red",
  "yellow",
  "gray",
];

export function nextThreadTagColor(catalog: ReadonlyArray<ThreadTagDefinition>): ThreadTagColor {
  const used = new Set(catalog.map((definition) => definition.color));
  return (
    NEW_TAG_COLOR_ORDER.find((color) => !used.has(color)) ??
    NEW_TAG_COLOR_ORDER[catalog.length % NEW_TAG_COLOR_ORDER.length]!
  );
}

export type NewThreadTagName =
  | { readonly status: "ok"; readonly name: ThreadTag }
  | { readonly status: "empty" | "invalid" | "duplicate" | "full" };

/** A tag name is its identity, so it matches by exact spelling and case once trimmed. */
export function checkNewThreadTagName(
  raw: string,
  catalog: ReadonlyArray<ThreadTagDefinition>,
): NewThreadTagName {
  if (raw.trim() === "") return { status: "empty" };
  const name = decodeThreadTag(raw);
  if (Option.isNone(name)) return { status: "invalid" };
  if (catalog.some((definition) => definition.name === name.value)) return { status: "duplicate" };
  if (catalog.length >= MAX_THREAD_TAG_CATALOG_SIZE) return { status: "full" };
  return { status: "ok", name: name.value };
}

export function addThreadTag(
  catalog: ReadonlyArray<ThreadTagDefinition>,
  name: ThreadTag,
  color: ThreadTagColor,
): ReadonlyArray<ThreadTagDefinition> {
  return [...catalog, { name, color }];
}

export function recolorThreadTag(
  catalog: ReadonlyArray<ThreadTagDefinition>,
  name: string,
  color: ThreadTagColor,
): ReadonlyArray<ThreadTagDefinition> {
  return catalog.map((definition) =>
    definition.name === name ? { ...definition, color } : definition,
  );
}

export function removeThreadTag(
  catalog: ReadonlyArray<ThreadTagDefinition>,
  name: string,
): ReadonlyArray<ThreadTagDefinition> {
  return catalog.filter((definition) => definition.name !== name);
}

/** Moves one place earlier (-1) or later (1); the ends stay put. */
export function moveThreadTag(
  catalog: ReadonlyArray<ThreadTagDefinition>,
  name: string,
  direction: -1 | 1,
): ReadonlyArray<ThreadTagDefinition> {
  const from = catalog.findIndex((definition) => definition.name === name);
  const to = from + direction;
  if (from === -1 || to < 0 || to >= catalog.length) return catalog;
  const next = [...catalog];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

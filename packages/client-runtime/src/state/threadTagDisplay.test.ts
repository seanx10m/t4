import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_SERVER_SETTINGS, type ThreadTagDefinition } from "@t3tools/contracts";

import {
  enabledThreadTagCatalog,
  resolveThreadTagChips,
  splitThreadTagChips,
  threadMatchesTagFilter,
  threadTagFilterOptions,
} from "./threadTagDisplay.ts";

const catalog: ReadonlyArray<ThreadTagDefinition> = [
  { name: "design", color: "violet" },
  { name: "spike", color: "orange" },
  { name: "loop", color: "teal" },
];

describe("enabledThreadTagCatalog", () => {
  it("answers null until the setting is on, whatever the catalog holds", () => {
    expect(enabledThreadTagCatalog({ ...DEFAULT_SERVER_SETTINGS, threadTagCatalog: catalog })).toBe(
      null,
    );
    expect(enabledThreadTagCatalog(null)).toBe(null);
    expect(
      enabledThreadTagCatalog({
        ...DEFAULT_SERVER_SETTINGS,
        threadTagsEnabled: true,
        threadTagCatalog: catalog,
      }),
    ).toBe(catalog);
  });
});

describe("resolveThreadTagChips", () => {
  it("lists catalog tags in catalog order, then other tags as the thread holds them", () => {
    expect(resolveThreadTagChips(["zeta", "loop", "alpha", "design"], catalog)).toEqual([
      { name: "design", color: "violet" },
      { name: "loop", color: "teal" },
      { name: "zeta", color: null },
      { name: "alpha", color: null },
    ]);
  });

  it("returns nothing for a thread without tags", () => {
    expect(resolveThreadTagChips(undefined, catalog)).toEqual([]);
    expect(resolveThreadTagChips([], catalog)).toEqual([]);
  });
});

describe("splitThreadTagChips", () => {
  it("shows two chips and folds the rest", () => {
    const chips = resolveThreadTagChips(["design", "spike", "loop"], catalog);
    const { shown, hidden } = splitThreadTagChips(chips);
    expect(shown.map((chip) => chip.name)).toEqual(["design", "spike"]);
    expect(hidden.map((chip) => chip.name)).toEqual(["loop"]);
    expect(splitThreadTagChips(chips.slice(0, 2)).hidden).toEqual([]);
  });
});

describe("threadMatchesTagFilter", () => {
  it.each([
    { tags: ["design"], selected: [], expected: true },
    { tags: undefined, selected: [], expected: true },
    { tags: undefined, selected: ["design"], expected: false },
    { tags: [], selected: ["design"], expected: false },
    { tags: ["design"], selected: ["design"], expected: true },
    { tags: ["spike"], selected: ["design", "spike"], expected: true },
    { tags: ["spike", "loop"], selected: ["design", "firstmate"], expected: false },
    { tags: ["Design"], selected: ["design"], expected: false },
  ])("matches $tags against $selected: $expected", ({ tags, selected, expected }) => {
    expect(threadMatchesTagFilter(tags, selected)).toBe(expected);
  });
});

describe("threadTagFilterOptions", () => {
  it("offers catalog tags first, then tags only threads carry, alphabetically", () => {
    expect(
      threadTagFilterOptions({
        catalogs: [catalog, [{ name: "design", color: "red" }]],
        threadTags: [["zeta", "design"], undefined, ["alpha", "loop"]],
      }),
    ).toEqual([
      { name: "design", color: "violet" },
      { name: "spike", color: "orange" },
      { name: "loop", color: "teal" },
      { name: "alpha", color: null },
      { name: "zeta", color: null },
    ]);
  });
});

import type { ThreadTagDefinition } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  addThreadTag,
  checkNewThreadTagName,
  moveThreadTag,
  nextThreadTagColor,
  recolorThreadTag,
  removeThreadTag,
} from "./ThreadTagsSettings.logic";

const catalog: ReadonlyArray<ThreadTagDefinition> = [
  { name: "design", color: "violet" },
  { name: "spike", color: "orange" },
  { name: "loop", color: "teal" },
];
const names = (value: ReadonlyArray<ThreadTagDefinition>) => value.map((entry) => entry.name);

describe("checkNewThreadTagName", () => {
  it.each([
    ["", "empty"],
    ["   ", "empty"],
    ["design", "duplicate"],
    ["  design  ", "duplicate"],
    ["two\nlines", "invalid"],
    ["x".repeat(65), "invalid"],
  ] as const)("rejects %j as %s", (raw, status) => {
    expect(checkNewThreadTagName(raw, catalog)).toEqual({ status });
  });

  it("trims a name and treats a different case as a different tag", () => {
    expect(checkNewThreadTagName("  firstmate ", catalog)).toEqual({
      status: "ok",
      name: "firstmate",
    });
    expect(checkNewThreadTagName("Design", catalog)).toEqual({ status: "ok", name: "Design" });
  });

  it("refuses a name once the catalog is full", () => {
    const full = Array.from({ length: 64 }, (_, index) => ({
      name: `tag-${index}`,
      color: "gray" as const,
    }));
    expect(checkNewThreadTagName("one-more", full)).toEqual({ status: "full" });
  });
});

describe("catalog edits", () => {
  it("adds at the end, recolors in place and removes by name", () => {
    expect(addThreadTag(catalog, "firstmate", "pink").at(-1)).toEqual({
      name: "firstmate",
      color: "pink",
    });
    expect(recolorThreadTag(catalog, "spike", "red")[1]).toEqual({ name: "spike", color: "red" });
    expect(names(removeThreadTag(catalog, "spike"))).toEqual(["design", "loop"]);
  });

  it("moves a tag one place and leaves the ends where they are", () => {
    expect(names(moveThreadTag(catalog, "loop", -1))).toEqual(["design", "loop", "spike"]);
    expect(names(moveThreadTag(catalog, "design", 1))).toEqual(["spike", "design", "loop"]);
    expect(moveThreadTag(catalog, "design", -1)).toBe(catalog);
    expect(moveThreadTag(catalog, "loop", 1)).toBe(catalog);
    expect(moveThreadTag(catalog, "missing", 1)).toBe(catalog);
  });
});

describe("nextThreadTagColor", () => {
  it("gives a new tag a color no tag has yet, then cycles", () => {
    expect(nextThreadTagColor([])).toBe("blue");
    expect(nextThreadTagColor([{ name: "a", color: "blue" }])).toBe("violet");
    const allUsed = (
      ["blue", "violet", "orange", "green", "pink", "teal", "red", "yellow", "gray"] as const
    ).map((color, index) => ({ name: `t${index}`, color }));
    expect(nextThreadTagColor(allUsed)).toBe("blue");
  });
});

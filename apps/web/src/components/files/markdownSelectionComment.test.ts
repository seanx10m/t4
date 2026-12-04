import { describe, expect, it } from "vite-plus/test";

import { reviewCommentContextRecord, reviewCommentFromRecord } from "~/lib/composerContextRecords";
import { anchorSelectionToSource, buildMarkdownSelectionComment } from "./markdownSelectionComment";

const SOURCE = [
  "# Title",
  "",
  "Some **bold** intro with a [link](https://example.com/page) inside.",
  "",
  "- first item",
  "- second item",
  "",
  "Closing line.",
].join("\n");

describe("anchorSelectionToSource", () => {
  it.each([
    ["rendered text across markup", "Some bold intro", { startLine: 3, endLine: 3 }],
    ["a selection spanning list items", "first item second item", { startLine: 5, endLine: 6 }],
    [
      "a link target inside the selection",
      "intro with a link inside",
      { startLine: 3, endLine: 3 },
    ],
    ["a heading", "Title", { startLine: 1, endLine: 1 }],
  ])("anchors %s", (_name, selected, expected) => {
    expect(anchorSelectionToSource(SOURCE, selected)).toEqual(expected);
  });

  it("returns null for text the source lacks and for empty selections", () => {
    expect(anchorSelectionToSource(SOURCE, "not in the file")).toBeNull();
    expect(anchorSelectionToSource(SOURCE, " *** ")).toBeNull();
  });
});

describe("buildMarkdownSelectionComment", () => {
  it("quotes the selection, keeps the source lines, and trims the note", () => {
    const comment = buildMarkdownSelectionComment({
      id: "c1",
      filePath: "docs/a.md",
      contents: SOURCE,
      selectedText: "first item\nsecond item",
      note: "  merge these  ",
    });
    expect(comment).toMatchObject({
      id: "c1",
      filePath: "docs/a.md",
      rangeLabel: "L5 to L6",
      diff: "- first item\n- second item",
      fenceLanguage: "md",
      text: "> first item\n> second item\n\nmerge these",
    });
  });

  it("keeps the comment when the selection has no source match", () => {
    const comment = buildMarkdownSelectionComment({
      id: "c2",
      filePath: "a.md",
      contents: SOURCE,
      selectedText: "Mermaid label",
      note: "why",
    });
    expect(comment).toMatchObject({
      rangeLabel: "selection",
      diff: "",
      text: "> Mermaid label\n\nwhy",
    });
  });

  it("survives the composer context record the agent receives", () => {
    const comment = buildMarkdownSelectionComment({
      id: "c3",
      filePath: "docs/a.md",
      contents: SOURCE,
      selectedText: "Closing line.",
      note: "cut this",
    });
    const record = reviewCommentContextRecord(comment);
    expect(record).toMatchObject({ rangeLabel: "L8", text: "> Closing line.\n\ncut this" });
    expect(reviewCommentFromRecord(record)).toMatchObject({
      text: comment.text,
      diff: "Closing line.",
    });
  });
});

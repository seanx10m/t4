import { describe, expect, it } from "vite-plus/test";

import { projectComposerContextForProvider } from "@t3tools/shared/composerContextReferences";

import {
  reviewCommentContextLabel,
  reviewCommentContextRecord,
  reviewCommentFromRecord,
} from "~/lib/composerContextRecords";
import {
  anchorSelectionToSource,
  buildMarkdownSelectionComment,
  buildResponseSelectionComment,
  responseCommentReference,
} from "./markdownSelectionComment";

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

describe("buildResponseSelectionComment", () => {
  it("anchors the quote to the response's source lines and names it by the quote", () => {
    const comment = buildResponseSelectionComment({
      id: "r1",
      messageText: SOURCE,
      selectedText: "first item\nsecond item",
      note: " merge these ",
    });
    expect(comment).toMatchObject({
      id: "r1",
      sectionId: "response",
      sectionTitle: "Response comment",
      filePath: "\u201cfirst item second item\u201d",
      rangeLabel: "L5 to L6",
      diff: "- first item\n- second item",
      fenceLanguage: "md",
      text: "> first item\n> second item\n\nmerge these",
    });
  });

  it("keeps the comment when the response text is not at hand", () => {
    const comment = buildResponseSelectionComment({
      id: "r2",
      messageText: "",
      selectedText: "Closing line.",
      note: "cut this",
    });
    expect(comment).toMatchObject({
      sectionId: "response",
      rangeLabel: "selection",
      diff: "",
      text: "> Closing line.\n\ncut this",
    });
    expect(comment.fenceLanguage).toBeUndefined();
  });

  it("reaches the agent as a response, with the quote and the note", () => {
    const comment = buildResponseSelectionComment({
      id: "r3",
      messageText: SOURCE,
      selectedText: "Closing line.",
      note: "cut this",
    });
    const record = reviewCommentContextRecord(comment);
    expect(record.label).toBe("\u201cClosing line.\u201d");
    expect(reviewCommentFromRecord(record)).toMatchObject({
      sectionId: "response",
      text: comment.text,
      diff: "Closing line.",
    });
    const projected = projectComposerContextForProvider({
      text: `[${record.label}](t3-context://v1/review-comment/${record.contextId})`,
      records: [record],
    });
    expect(projected).toContain(
      "response: your earlier response, at \u201cClosing line.\u201d\nrange: L8 (7-7)\nsection: Response comment\ncomment:\n  > Closing line.\n  \n  cut this\nmd:\n  Closing line.",
    );
    expect(projected).not.toContain("file:");
  });
});

describe("responseCommentReference", () => {
  it.each([
    ["short text as is", "  a  short   quote ", "\u201ca short quote\u201d"],
    [
      "long text cut at 40 characters",
      "Select text in a rendered markdown file and add a note",
      "\u201cSelect text in a rendered markdown file\u2026\u201d",
    ],
    [
      "whole emoji",
      `${"a".repeat(39)}\u{1F600}\u{1F600}`,
      `\u201c${"a".repeat(39)}\u{1F600}\u2026\u201d`,
    ],
  ])("keeps %s", (_name, selected, expected) => {
    expect(responseCommentReference(selected)).toBe(expected);
  });

  it("labels the chip with the quote, not a file name and line", () => {
    const comment = buildResponseSelectionComment({
      id: "r4",
      messageText: SOURCE,
      selectedText: "and/or a path/like text",
      note: "n",
    });
    expect(reviewCommentContextLabel(comment)).toBe("\u201cand/or a path/like text\u201d");
  });
});

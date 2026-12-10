import { RESPONSE_COMMENT_SECTION_ID } from "@t3tools/shared/composerContextReferences";

import { buildFileReviewComment, type ReviewCommentContext } from "~/reviewCommentContext";

const WORD_CHARACTER = /[\p{L}\p{N}]/u;
const EDGE_LENGTH = 24;

function project(value: string) {
  let letters = "";
  const offsets: number[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index]!;
    if (!WORD_CHARACTER.test(character)) continue;
    letters += character.toLowerCase();
    offsets.push(index);
  }
  return { letters, offsets };
}

/**
 * Maps text selected in the rendered view back to 1-based source lines. Rendering drops
 * markup, so the match runs on letters and digits only. When the whole selection is not
 * contiguous in the source (a link target sits inside it), its first and last words anchor it.
 * The first match wins when the same text appears twice.
 */
export function anchorSelectionToSource(
  source: string,
  selectedText: string,
): { readonly startLine: number; readonly endLine: number } | null {
  const selected = project(selectedText).letters;
  if (selected.length === 0) return null;
  const { letters, offsets } = project(source);

  let first = letters.indexOf(selected);
  let last = first < 0 ? -1 : first + selected.length - 1;
  if (first < 0) {
    const edge = Math.min(EDGE_LENGTH, Math.max(1, Math.floor(selected.length / 3)));
    first = letters.indexOf(selected.slice(0, edge));
    if (first < 0) return null;
    const tail = selected.slice(-edge);
    const tailAt = letters.indexOf(tail, first);
    if (tailAt < 0) return null;
    last = tailAt + tail.length - 1;
  }

  const lineAt = (offset: number) => {
    let line = 1;
    for (let index = 0; index < offset; index += 1) if (source[index] === "\n") line += 1;
    return line;
  };
  return { startLine: lineAt(offsets[first]!), endLine: lineAt(offsets[last]!) };
}

/** The agent reads the selection as a blockquote, then the note. */
function quoteWithNote(selectedText: string, note: string): string {
  const quote = selectedText
    .split("\n")
    .map((line) => `> ${line}`.trimEnd())
    .join("\n");
  return `${quote}\n\n${note.trim()}`;
}

/** A composer review comment for text selected in rendered markdown; the agent sees the quote and the note. */
export function buildMarkdownSelectionComment(input: {
  id: string;
  filePath: string;
  contents: string;
  selectedText: string;
  note: string;
}): ReviewCommentContext {
  const selectedText = input.selectedText.trim();
  const text = quoteWithNote(selectedText, input.note);
  const anchor = anchorSelectionToSource(input.contents, selectedText);
  if (anchor === null) {
    return {
      id: input.id,
      sectionId: `file:${input.filePath}`,
      // oxlint-disable-next-line t3code/no-untranslated-copy -- stored in the review comment record sent to the agent
      sectionTitle: "File comment",
      filePath: input.filePath,
      startIndex: 0,
      endIndex: 0,
      rangeLabel: "selection",
      text,
      diff: "",
    };
  }
  return buildFileReviewComment({
    id: input.id,
    filePath: input.filePath,
    startLine: anchor.startLine,
    endLine: anchor.endLine,
    text,
    contents: input.contents,
  });
}

const RESPONSE_REFERENCE_LENGTH = 40;

/** A short quote of the selection that names where in a response a comment sits. */
export function responseCommentReference(selectedText: string): string {
  const flat = Array.from(selectedText.replace(/\s+/g, " ").trim());
  const excerpt =
    flat.length > RESPONSE_REFERENCE_LENGTH
      ? `${flat.slice(0, RESPONSE_REFERENCE_LENGTH).join("").trimEnd()}\u2026`
      : flat.join("");
  return `\u201c${excerpt}\u201d`;
}

/**
 * The same comment for text selected in an assistant response. `messageText` is the response's
 * markdown, so the lines anchor the way a file's do; a short quote of the selection stands in for
 * the file path.
 */
export function buildResponseSelectionComment(input: {
  id: string;
  messageText: string;
  selectedText: string;
  note: string;
}): ReviewCommentContext {
  const comment = buildMarkdownSelectionComment({
    id: input.id,
    filePath: responseCommentReference(input.selectedText),
    contents: input.messageText,
    selectedText: input.selectedText,
    note: input.note,
  });
  return {
    ...comment,
    sectionId: RESPONSE_COMMENT_SECTION_ID,
    // oxlint-disable-next-line t3code/no-untranslated-copy -- stored in the review comment record sent to the agent
    sectionTitle: "Response comment",
    ...(comment.diff === "" ? {} : { fenceLanguage: "md" }),
  };
}

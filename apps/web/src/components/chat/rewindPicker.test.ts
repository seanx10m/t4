import { MessageId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";
import type { ChatMessage } from "../../types";
import { createEscapeChord, deriveRewindPickerItems, ESCAPE_CHORD_WINDOW_MS } from "./rewindPicker";

const message = (id: string, role: ChatMessage["role"], text: string): ChatMessage => ({
  id: MessageId.make(id),
  role,
  text,
  runId: null,
  streaming: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

describe("createEscapeChord", () => {
  it("reads a press inside the window as a double press, once", () => {
    let now = 1_000;
    const chord = createEscapeChord(() => now);
    expect(chord.press()).toBe(false);
    now += ESCAPE_CHORD_WINDOW_MS;
    expect(chord.press()).toBe(true);
    // The double press used up the chord, so a third press starts over.
    now += 10;
    expect(chord.press()).toBe(false);
  });

  it("starts over when the second press comes too late", () => {
    let now = 1_000;
    const chord = createEscapeChord(() => now);
    chord.press();
    now += ESCAPE_CHORD_WINDOW_MS + 1;
    expect(chord.press()).toBe(false);
  });
});

describe("deriveRewindPickerItems", () => {
  it("lists user messages with a rewind target, newest first, with short previews", () => {
    const items = deriveRewindPickerItems({
      messages: [
        message("m1", "user", "first"),
        message("a1", "assistant", "reply"),
        message("m2", "user", "no checkpoint"),
        message("m3", "user", `${"long ".repeat(60)}\n tail`),
        message("m4", "user", "  "),
      ],
      revertTurnCountByUserMessageId: new Map([
        [MessageId.make("m1"), 0],
        [MessageId.make("m3"), 2],
        [MessageId.make("m4"), 3],
      ]),
    });
    expect(items.map((item) => [item.messageId, item.turnCount])).toEqual([
      ["m4", 3],
      ["m3", 2],
      ["m1", 0],
    ]);
    expect(items[0]?.preview).toBe("(attachment only)");
    expect(items[1]?.preview.length).toBeLessThanOrEqual(100);
    expect(items[1]?.preview.endsWith("…")).toBe(true);
  });
});

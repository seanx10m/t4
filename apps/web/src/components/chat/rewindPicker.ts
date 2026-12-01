import type { MessageId } from "@t3tools/contracts";
import type { ChatMessage } from "../../types";

/** Two Escape presses closer together than this open the rewind picker, as in Claude Code. */
export const ESCAPE_CHORD_WINDOW_MS = 500;

const PREVIEW_MAX_LENGTH = 100;

export interface RewindPickerItem {
  readonly messageId: MessageId;
  readonly turnCount: number;
  readonly preview: string;
}

/** Remembers the last Escape press so a second one inside the window reads as a double press. */
export function createEscapeChord(now: () => number = Date.now) {
  let lastPressAt: number | null = null;
  return {
    /** True when this press follows another within the window; a double press resets the chord. */
    press(): boolean {
      const at = now();
      const isDouble = lastPressAt !== null && at - lastPressAt <= ESCAPE_CHORD_WINDOW_MS;
      lastPressAt = isDouble ? null : at;
      return isDouble;
    },
    reset() {
      lastPressAt = null;
    },
  };
}

function previewOf(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length === 0) return "(attachment only)";
  return collapsed.length > PREVIEW_MAX_LENGTH
    ? `${collapsed.slice(0, PREVIEW_MAX_LENGTH - 1)}…`
    : collapsed;
}

/** Earlier user messages the thread can rewind to, newest first. */
export function deriveRewindPickerItems(input: {
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly revertTurnCountByUserMessageId: ReadonlyMap<MessageId, number>;
}): ReadonlyArray<RewindPickerItem> {
  const items: RewindPickerItem[] = [];
  for (const message of input.messages) {
    const turnCount = input.revertTurnCountByUserMessageId.get(message.id);
    if (message.role !== "user" || turnCount === undefined) continue;
    items.push({ messageId: message.id, turnCount, preview: previewOf(message.text) });
  }
  return items.toReversed();
}

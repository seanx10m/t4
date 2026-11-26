import { describe, expect, it } from "vite-plus/test";

import { createReadAloud, type SpeechBackend } from "./readAloud";
import { findLatestAssistantMessage, toggleLatestAssistantMessage } from "./readLatest";

const message = (id: string, role: string, text: string, streaming = false) => ({
  id,
  role,
  text,
  streaming,
});

describe("toggleLatestAssistantMessage", () => {
  it("skips user, streaming, and empty messages", () => {
    const messages = [
      message("a", "assistant", "First."),
      message("b", "assistant", "Second."),
      message("c", "user", "Thanks"),
      message("d", "assistant", "  "),
      message("e", "assistant", "Typing", true),
    ];
    expect(findLatestAssistantMessage(messages)?.id).toBe("b");
    expect(findLatestAssistantMessage([message("c", "user", "Hi")])).toBeNull();
  });

  it("reads the latest message, then stops it on the second press", () => {
    const calls: string[] = [];
    const backend: SpeechBackend = {
      speak: (text) => void calls.push(`speak:${text}`),
      cancel: () => void calls.push("cancel"),
    };
    const readAloud = createReadAloud(() => backend);
    const messages = [message("a", "assistant", "One."), message("b", "assistant", "Two.")];
    expect(toggleLatestAssistantMessage(messages, readAloud)).toBe(true);
    expect(readAloud.getSpeakingId()).toBe("b");
    toggleLatestAssistantMessage(messages, readAloud);
    expect(readAloud.getSpeakingId()).toBeNull();
    expect(calls).toEqual(["speak:Two.", "cancel"]);
    expect(toggleLatestAssistantMessage([], readAloud)).toBe(false);
  });
});

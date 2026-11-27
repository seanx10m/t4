import type { ReadAloud } from "./readAloud";

interface SpokenMessage {
  readonly id: string;
  readonly role: string;
  readonly text: string;
  readonly streaming: boolean;
}

/** The newest finished assistant message with something to say. */
export function findLatestAssistantMessage<T extends SpokenMessage>(
  messages: ReadonlyArray<T>,
): T | null {
  return (
    messages.findLast(
      (message) => message.role === "assistant" && !message.streaming && message.text.trim() !== "",
    ) ?? null
  );
}

/** Reads the latest assistant message, or stops it when it is the one already playing. */
export function toggleLatestAssistantMessage(
  messages: ReadonlyArray<SpokenMessage>,
  readAloud: Pick<ReadAloud, "toggle">,
): boolean {
  const message = findLatestAssistantMessage(messages);
  if (message === null) return false;
  readAloud.toggle(message.id, message.text);
  return true;
}

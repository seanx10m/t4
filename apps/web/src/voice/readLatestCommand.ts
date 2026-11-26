import type { ScopedThreadRef } from "@t3tools/contracts";

import { readThreadProjection } from "../state/entities";
import { readFeature } from "../state/features";
import { readAloud } from "./readAloudRuntime";
import { toggleLatestAssistantMessage } from "./readLatest";

/** Whether the read-aloud command applies to this thread right now. */
export function canReadLatestAloud(
  threadRef: ScopedThreadRef | null,
): threadRef is ScopedThreadRef {
  return (
    threadRef !== null &&
    readFeature("voice.readAloud", threadRef.environmentId) &&
    readAloud.isAvailable()
  );
}

/** Shortcut and palette entry: read the thread's latest assistant message, or stop it. */
export function readLatestAloud(threadRef: ScopedThreadRef | null): boolean {
  if (!canReadLatestAloud(threadRef)) return false;
  return toggleLatestAssistantMessage(
    readThreadProjection(threadRef)?.projection.messages ?? [],
    readAloud,
  );
}

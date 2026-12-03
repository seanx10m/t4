import type { ScopedThreadRef } from "@t3tools/contracts";
import { scopedThreadKey } from "@t3tools/client-runtime/environment";

type Listener = (threadKey: string) => boolean;

const listeners = new Set<Listener>();

/** Asks the mounted chat header for this thread to open its title editor. Returns whether one did. */
export function requestThreadRename(threadRef: ScopedThreadRef): boolean {
  const threadKey = scopedThreadKey(threadRef);
  let handled = false;
  for (const listener of listeners) {
    if (listener(threadKey)) handled = true;
  }
  return handled;
}

export function subscribeThreadRenameRequests(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

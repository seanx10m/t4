/**
 * Multi-window desktop: a thread is open in one window only. This window tells the desktop main
 * process which thread it shows. When another window already has it, main brings that window
 * forward and answers `false`, and this window steps back to where it was.
 */
export function createThreadClaimReporter(deps: {
  readonly claim: (threadKey: string | null) => Promise<boolean>;
  /** Told which thread was refused; the route may have moved on while the answer was on its way. */
  readonly stepBack: (refusedThreadKey: string) => void;
}): {
  readonly report: (threadKey: string | null) => Promise<void>;
  /** Forget what main holds for this window, so the next report is sent again. */
  readonly reset: () => void;
} {
  let claimedKey: string | null = null;
  // Route changes can outpace the IPC round trip; answers apply in the order asked.
  let queue: Promise<void> = Promise.resolve();
  const enqueue = (task: () => Promise<void> | void) => {
    queue = queue.then(task);
    return queue;
  };
  return {
    report: (threadKey) =>
      enqueue(async () => {
        if (threadKey === claimedKey) return;
        const claimed = await deps.claim(threadKey).catch(() => true);
        if (claimed) claimedKey = threadKey;
        else if (threadKey !== null) deps.stepBack(threadKey);
      }),
    reset: () => void enqueue(() => void (claimedKey = null)),
  };
}

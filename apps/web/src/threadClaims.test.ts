import { describe, expect, it, vi } from "vite-plus/test";

import { createThreadClaimReporter } from "./threadClaims";

describe("createThreadClaimReporter", () => {
  it("claims a thread once, releases on leaving, and steps back when another window owns it", async () => {
    const owned = new Set(["thread-b"]);
    const claim = vi.fn(async (key: string | null) => key === null || !owned.has(key));
    const stepBack = vi.fn();
    const { report, reset } = createThreadClaimReporter({ claim, stepBack });

    await report("thread-a");
    await report("thread-a");
    expect(claim.mock.calls).toEqual([["thread-a"]]);

    await report("thread-b");
    expect(stepBack).toHaveBeenCalledWith("thread-b");
    expect(stepBack).toHaveBeenCalledTimes(1);

    // The refused claim left thread-a in place, so going back to it asks nothing.
    await report("thread-a");
    expect(claim).toHaveBeenCalledTimes(2);

    await report(null);
    expect(claim).toHaveBeenLastCalledWith(null);

    // After the setting goes off and on again, main is told once more.
    await report("thread-a");
    reset();
    await report("thread-a");
    expect(claim.mock.calls.filter(([key]) => key === "thread-a")).toHaveLength(3);
  });
});

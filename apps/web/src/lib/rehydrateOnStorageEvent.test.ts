import { describe, expect, it, vi } from "vite-plus/test";

import { rehydrateOnStorageEvent } from "./rehydrateOnStorageEvent";

describe("rehydrateOnStorageEvent", () => {
  it("reads the store back only when its own key was written elsewhere", () => {
    const listeners: Array<(event: StorageEvent) => void> = [];
    const target = {
      addEventListener: (_type: string, listener: (event: StorageEvent) => void) => {
        listeners.push(listener);
      },
    } as unknown as Pick<Window, "addEventListener">;
    const rehydrate = vi.fn();
    rehydrateOnStorageEvent(
      { persist: { rehydrate, getOptions: () => ({ name: "key" }) } },
      target,
    );

    listeners[0]?.({ key: "other" } as StorageEvent);
    expect(rehydrate).not.toHaveBeenCalled();
    listeners[0]?.({ key: "key" } as StorageEvent);
    expect(rehydrate).toHaveBeenCalledTimes(1);
  });
});

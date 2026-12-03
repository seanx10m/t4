interface PersistedStore {
  readonly persist: {
    readonly rehydrate: () => unknown;
    readonly getOptions: () => { readonly name?: string | undefined };
  };
}

/**
 * A store that saves its whole state under one key would, in a second window of the same app,
 * save an older copy over this window's changes. Writes from another window raise `storage`
 * here, so the store reads them back and the next save starts from them.
 */
export function rehydrateOnStorageEvent(
  store: PersistedStore,
  target: Pick<Window, "addEventListener"> | undefined = typeof window === "undefined"
    ? undefined
    : window,
): void {
  if (typeof target?.addEventListener !== "function") return;
  target.addEventListener("storage", (event) => {
    if (event.key !== store.persist.getOptions().name) return;
    void store.persist.rehydrate();
  });
}

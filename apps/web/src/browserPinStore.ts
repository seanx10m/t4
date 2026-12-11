// t4 fork: pinned browser pages, shown above Recent on the new-tab page and in the Browser pickers.
import type { ScopedThreadRef } from "@t3tools/contracts";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import {
  BROWSER_HISTORY_MAX_ENTRIES_PER_PROJECT,
  BROWSER_HISTORY_MAX_TITLE_LENGTH,
  browserPageKey,
  isValidHistoryTimestamp,
  normalizeHistoryUrl,
  readEnvironmentHostname,
  resolveThreadProjectKey,
  useBrowserHistoryStore,
  useThreadHistoryProjectKey,
} from "./browserHistoryStore";
import { rehydrateOnStorageEvent } from "./lib/rehydrateOnStorageEvent";
import { resolveStorage } from "./lib/storage";

export type BrowserPin = { url: string; pinnedAt: number; title?: string };

const BROWSER_PINS_MAX_PER_PROJECT = BROWSER_HISTORY_MAX_ENTRIES_PER_PROJECT;

const BROWSER_PINS_STORAGE_KEY = "t3code:browser-pins:v1";

interface BrowserPinStoreState {
  /** Pin order, oldest first. */
  byProjectKey: Record<string, BrowserPin[]>;
  pin: (
    projectKey: string,
    url: string,
    at: number,
    options?: { title?: string | undefined; environmentHostname?: string | null | undefined },
  ) => void;
  /** Unpinning returns the page to Recent. */
  unpin: (projectKey: string, url: string, at: number, environmentHostname?: string | null) => void;
}

function pinTitle(title: string | undefined): { title?: string } {
  const trimmed = title?.trim().slice(0, BROWSER_HISTORY_MAX_TITLE_LENGTH);
  return trimmed ? { title: trimmed } : {};
}

export function migratePersistedBrowserPinState(persistedState: unknown): {
  byProjectKey: Record<string, BrowserPin[]>;
} {
  if (!persistedState || typeof persistedState !== "object") return { byProjectKey: {} };
  const raw = (persistedState as { byProjectKey?: unknown }).byProjectKey;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { byProjectKey: {} };
  const byProjectKey: Record<string, BrowserPin[]> = {};
  for (const [projectKey, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(value)) continue;
    const seen = new Set<string>();
    const pins = value
      .flatMap<BrowserPin>((candidate) => {
        if (!candidate || typeof candidate !== "object") return [];
        const { url, pinnedAt, title } = candidate as Record<string, unknown>;
        const normalized = typeof url === "string" ? normalizeHistoryUrl(url) : null;
        const key = normalized ? browserPageKey(normalized) : null;
        if (!normalized || !key || seen.has(key) || !isValidHistoryTimestamp(pinnedAt)) return [];
        seen.add(key);
        return [
          { url: normalized, pinnedAt, ...pinTitle(typeof title === "string" ? title : undefined) },
        ];
      })
      .slice(0, BROWSER_PINS_MAX_PER_PROJECT);
    if (pins.length > 0) byProjectKey[projectKey] = pins;
  }
  return { byProjectKey };
}

export const useBrowserPinStore = create<BrowserPinStoreState>()(
  persist(
    (set, get) => ({
      byProjectKey: {},
      pin: (projectKey, url, at, options) => {
        const normalized = normalizeHistoryUrl(url);
        if (!normalized) return;
        const key = browserPageKey(normalized, options?.environmentHostname);
        const pins = get().byProjectKey[projectKey] ?? [];
        // Pins are explicit, so a full list refuses new ones rather than dropping old ones.
        if (
          pins.length >= BROWSER_PINS_MAX_PER_PROJECT ||
          pins.some((pin) => browserPageKey(pin.url, options?.environmentHostname) === key)
        )
          return;
        set((state) => ({
          byProjectKey: {
            ...state.byProjectKey,
            [projectKey]: [...pins, { url: normalized, pinnedAt: at, ...pinTitle(options?.title) }],
          },
        }));
      },
      unpin: (projectKey, url, at, environmentHostname) => {
        const key = browserPageKey(url, environmentHostname);
        const pins = get().byProjectKey[projectKey] ?? [];
        const removed = pins.find((pin) => browserPageKey(pin.url, environmentHostname) === key);
        if (!key || !removed) return;
        const rest = pins.filter((pin) => pin !== removed);
        set((state) => {
          const { [projectKey]: _removed, ...others } = state.byProjectKey;
          return { byProjectKey: rest.length > 0 ? { ...others, [projectKey]: rest } : others };
        });
        useBrowserHistoryStore.getState().restoreUrl(projectKey, removed.url, at, {
          title: removed.title,
          environmentHostname,
        });
      },
    }),
    {
      name: BROWSER_PINS_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() =>
        resolveStorage(typeof window !== "undefined" ? window.localStorage : undefined),
      ),
      partialize: (state) => ({ byProjectKey: state.byProjectKey }),
      migrate: migratePersistedBrowserPinState,
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...migratePersistedBrowserPinState(persistedState),
      }),
    },
  ),
);

rehydrateOnStorageEvent(useBrowserPinStore);

export function pinUrlForThread(ref: ScopedThreadRef, url: string, title?: string): void {
  const projectKey = resolveThreadProjectKey(ref);
  if (!projectKey) return;
  useBrowserPinStore.getState().pin(projectKey, url, Date.now(), {
    title,
    environmentHostname: readEnvironmentHostname(ref.environmentId),
  });
}

export function unpinUrlForThread(ref: ScopedThreadRef, url: string): void {
  const projectKey = resolveThreadProjectKey(ref);
  if (!projectKey) return;
  useBrowserPinStore
    .getState()
    .unpin(projectKey, url, Date.now(), readEnvironmentHostname(ref.environmentId));
}

const EMPTY_PINS: ReadonlyArray<BrowserPin> = [];

export function useThreadPins(ref: ScopedThreadRef): ReadonlyArray<BrowserPin> {
  const projectKey = useThreadHistoryProjectKey(ref);
  return useBrowserPinStore(
    (state) => (projectKey ? state.byProjectKey[projectKey] : undefined) ?? EMPTY_PINS,
  );
}

export function resetBrowserPinsForTests(): void {
  useBrowserPinStore.setState({ byProjectKey: {} });
  useBrowserPinStore.persist.clearStorage();
}

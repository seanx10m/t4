import { beforeEach, describe, expect, it } from "vite-plus/test";

import { resetBrowserHistoryForTests, useBrowserHistoryStore } from "./browserHistoryStore";
import {
  migratePersistedBrowserPinState,
  resetBrowserPinsForTests,
  useBrowserPinStore,
} from "./browserPinStore";

const pins = () => useBrowserPinStore.getState().byProjectKey["proj-a"];
const history = () => useBrowserHistoryStore.getState().byProjectKey["proj-a"];

beforeEach(() => {
  resetBrowserHistoryForTests();
  resetBrowserPinsForTests();
});

describe("useBrowserPinStore", () => {
  it("appends pins in pin order and pins a page once, whichever host names it", () => {
    const { pin } = useBrowserPinStore.getState();
    pin("proj-a", "http://localhost:5173/", 1, { title: "Dev" });
    pin("proj-a", "https://example.com/", 2);
    pin("proj-a", "http://127.0.0.1:5173/", 3);
    pin("proj-a", "http://192.168.64.2:5173/", 4, { environmentHostname: "192.168.64.2" });
    expect(pins()).toEqual([
      { url: "http://localhost:5173/", pinnedAt: 1, title: "Dev" },
      { url: "https://example.com/", pinnedAt: 2 },
    ]);
  });

  it("returns an unpinned page to Recent at its own visit time", () => {
    useBrowserHistoryStore.getState().recordVisit("proj-a", "http://a.test/", 10);
    useBrowserHistoryStore.getState().recordVisit("proj-a", "http://b.test/", 20);
    useBrowserPinStore.getState().pin("proj-a", "http://a.test/", 30);
    useBrowserPinStore.getState().unpin("proj-a", "http://a.test/", 40);
    expect(pins()).toBeUndefined();
    expect(history()).toEqual([
      { url: "http://b.test/", lastVisitedAt: 20 },
      { url: "http://a.test/", lastVisitedAt: 10 },
    ]);
  });

  it("puts a never-visited page into Recent at the unpin time with its pinned title", () => {
    useBrowserHistoryStore.getState().recordVisit("proj-a", "http://b.test/", 20);
    useBrowserPinStore.getState().pin("proj-a", "http://localhost:5173/", 30, { title: "Dev" });
    useBrowserPinStore.getState().unpin("proj-a", "http://127.0.0.1:5173/", 40);
    expect(pins()).toBeUndefined();
    expect(history()).toEqual([
      { url: "http://localhost:5173/", lastVisitedAt: 40, title: "Dev" },
      { url: "http://b.test/", lastVisitedAt: 20 },
    ]);
  });
});

describe("migratePersistedBrowserPinState", () => {
  it("drops malformed state, invalid pins, and repeats of a page", () => {
    expect(migratePersistedBrowserPinState(null)).toEqual({ byProjectKey: {} });
    expect(migratePersistedBrowserPinState({ byProjectKey: [] })).toEqual({ byProjectKey: {} });
    expect(
      migratePersistedBrowserPinState({
        byProjectKey: {
          good: [
            { url: "http://localhost:5173/", pinnedAt: 1, title: "Dev" },
            { url: "http://127.0.0.1:5173/", pinnedAt: 2 },
            { url: "ftp://ghost.test/", pinnedAt: 3 },
            { url: "http://a.test/", pinnedAt: Number.NaN },
            { url: 42, pinnedAt: 4 },
            "junk",
            { url: "a.test/b", pinnedAt: 5, title: 7 },
          ],
          bad: "junk",
          empty: [],
        },
      }),
    ).toEqual({
      byProjectKey: {
        good: [
          { url: "http://localhost:5173/", pinnedAt: 1, title: "Dev" },
          { url: "https://a.test/b", pinnedAt: 5 },
        ],
      },
    });
  });
});

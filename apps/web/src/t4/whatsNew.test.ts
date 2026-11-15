import { describe, expect, it } from "vite-plus/test";

import { T4_WHATS_NEW, unseenT4WhatsNew } from "./whatsNew";

describe("T4_WHATS_NEW", () => {
  it("has unique ids and a PR for every entry", () => {
    const ids = T4_WHATS_NEW.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const entry of T4_WHATS_NEW) {
      expect(entry.pr).toBeGreaterThan(0);
      expect(entry.title.trim()).not.toBe("");
      expect(entry.detail.trim()).not.toBe("");
    }
  });

  it("reports only entries the viewer has not seen", () => {
    const [first, second] = T4_WHATS_NEW;
    expect(unseenT4WhatsNew(T4_WHATS_NEW, new Set()).length).toBe(T4_WHATS_NEW.length);
    const unseen = unseenT4WhatsNew([first!, second!], new Set([second!.id]));
    expect(unseen.map((entry) => entry.id)).toEqual([first!.id]);
  });
});

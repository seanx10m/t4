import { describe, expect, it } from "vite-plus/test";

import {
  buildThreadActionMenuItems,
  threadTagFromMenuId,
  threadTagMenuId,
  type ThreadActionMenuState,
} from "./threadActionMenu.logic";

const baseState: ThreadActionMenuState = {
  canOperate: true,
  branch: null,
  projectFilter: null,
  isPinned: false,
  isSettled: false,
  autoSettleEnabled: true,
  isSnoozed: false,
  canSnoozeNow: true,
  isRegeneratingTitle: false,
  isRunning: false,
  supports: {
    settlement: true,
    autoSettleOptOut: true,
    snooze: true,
    pinning: true,
    titleRegeneration: true,
  },
  snoozePresets: [
    { id: "hour", label: "In 1 hour", whenLabel: "3:00 PM", snoozedUntil: "2026-08-07T15:00:00Z" },
  ],
};

describe("buildThreadActionMenuItems", () => {
  it.each([false, true])(
    "disables both lifecycle directions without permission (reversed: %s)",
    (reversed) => {
      const items = buildThreadActionMenuItems({
        ...baseState,
        canOperate: false,
        isPinned: reversed,
        isSettled: reversed,
        isSnoozed: reversed,
      });
      const expected = reversed
        ? [
            "unpin",
            "unsettle",
            "unsnooze",
            "rename",
            "regenerate-title",
            "auto-settle",
            "archive",
            "delete",
          ]
        : [
            "pin",
            "settle",
            "snooze",
            "rename",
            "regenerate-title",
            "auto-settle",
            "archive",
            "delete",
          ];
      expect(items.filter((item) => item.disabled).map((item) => item.id)).toEqual(expected);
      expect(
        items.find((item) => item.id === "snooze")?.children?.every((child) => child.disabled) ??
          true,
      ).toBe(true);
    },
  );

  it("disables archive and turning into a project while the thread is running", () => {
    const items = buildThreadActionMenuItems({
      ...baseState,
      isRunning: true,
      canTurnIntoProject: true,
    });
    expect(items.find((item) => item.id === "archive")?.disabled).toBe(true);
    expect(items.find((item) => item.id === "turn-into-project")?.disabled).toBe(true);
  });

  it("disables only rename where no inline title editor exists", () => {
    const items = buildThreadActionMenuItems({ ...baseState, canRename: false });
    expect(items.filter((item) => item.disabled).map((item) => item.id)).toEqual(["rename"]);
  });

  it.each([
    [undefined, null],
    [null, "priority:none"],
    [2, "priority:2"],
  ] as const)("shows priority only when enabled (priority: %s)", (priority, checked) => {
    const menu = buildThreadActionMenuItems({ ...baseState, priority }).find(
      (item) => item.id === "priority",
    );
    const checkedIds = menu?.children?.filter((child) => child.checked).map((child) => child.id);
    expect(checkedIds ?? null).toEqual(checked === null ? null : [checked]);
  });

  describe("tags", () => {
    const catalog = [
      { name: "design", color: "violet" },
      { name: "spike", color: "orange" },
    ] as const;
    const tagsMenu = (state: Partial<ThreadActionMenuState>) =>
      buildThreadActionMenuItems({ ...baseState, ...state }).find((item) => item.id === "tags");

    it("is left out while thread tags are off", () => {
      expect(tagsMenu({ tags: undefined })).toBeUndefined();
    });

    it("checks the catalog tags the thread holds and lists held tags the catalog lacks", () => {
      const menu = tagsMenu({ tags: { catalog, held: ["spike", "stray"] } });
      expect(menu?.children?.map(({ id, checked }) => [id, checked ?? null] as const)).toEqual([
        [threadTagMenuId("design"), false],
        [threadTagMenuId("spike"), true],
        [threadTagMenuId("stray"), true],
        ["tag-settings", null],
      ]);
    });

    it("disables the whole submenu without permission", () => {
      const menu = tagsMenu({ canOperate: false, tags: { catalog, held: [] } });
      expect(menu?.disabled).toBe(true);
      expect(menu?.children?.every((child) => child.disabled)).toBe(true);
    });

    it("reads a tag back out of its menu id, colons included", () => {
      expect(threadTagFromMenuId(threadTagMenuId("area:web"))).toBe("area:web");
      expect(threadTagFromMenuId("tags")).toBeNull();
      expect(threadTagFromMenuId("tag-settings")).toBeNull();
    });
  });
});

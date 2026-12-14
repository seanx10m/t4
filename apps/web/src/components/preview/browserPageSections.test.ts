import { describe, expect, it } from "vite-plus/test";

import { deriveBrowserPageSections, localServerFolder } from "./browserPageSections";

describe("deriveBrowserPageSections", () => {
  it("lists a pinned page only under Pinned, titled from history when the pin has no title", () => {
    const sections = deriveBrowserPageSections({
      pins: [
        { url: "http://localhost:5173/", pinnedAt: 1 },
        { url: "https://example.com/", pinnedAt: 2, title: "Pinned title" },
      ],
      history: [
        { url: "http://127.0.0.1:5173/", lastVisitedAt: 30, title: "Dev app" },
        { url: "https://example.com/", lastVisitedAt: 20, title: "History title" },
        { url: "https://docs.test/", lastVisitedAt: 10 },
      ],
      servers: [
        { requestedUrl: "http://127.0.0.1:5173/", port: 5173 },
        { requestedUrl: "http://192.168.64.2:5174/", port: 5174 },
        { requestedUrl: "http://localhost:5175/", port: 5175 },
      ],
      environmentHostname: "192.168.64.2",
    });
    expect(sections.pinned).toEqual([
      { url: "http://localhost:5173/", pinnedAt: 1, title: "Dev app" },
      { url: "https://example.com/", pinnedAt: 2, title: "Pinned title" },
    ]);
    expect(sections.recent.map((entry) => entry.url)).toEqual(["https://docs.test/"]);
    expect(sections.servers.map((server) => server.port)).toEqual([5174, 5175]);
  });
});

describe("localServerFolder", () => {
  it.each([
    ["/Users/me/code/t4/apps/web", "/Users/me/code/t4", "t4/apps/web"],
    ["/Users/me/code/winy/web", "/Users/me/code/t4", "winy/web"],
    ["/srv/apps/marketing/site", "/Users/me/code/t4", "marketing/site"],
    ["/srv/apps/marketing/site", null, "marketing/site"],
    ["C:\\code\\t4\\apps\\web", "C:\\code\\t4", "t4/apps/web"],
  ])("labels %s under project %s as %s", (cwd, projectRoot, folder) => {
    expect(localServerFolder(cwd, projectRoot)).toBe(folder);
  });
});

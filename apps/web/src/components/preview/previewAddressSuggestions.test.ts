import { describe, expect, it } from "vite-plus/test";

import { matchAddressSuggestions } from "./previewAddressSuggestions";
import type { PreviewableServer } from "./useDiscoveredLocalServers";

function server(port: number, cwd: string): PreviewableServer {
  const url = `http://localhost:${port}/`;
  return {
    host: "localhost",
    port,
    url,
    requestedUrl: url,
    processName: "node",
    pid: port,
    terminal: null,
    source: "scanner",
    cwd,
  };
}

describe("matchAddressSuggestions", () => {
  it("lists Pinned, then Recent, then Local servers, matching titles, addresses and folders", () => {
    const sections = {
      pinned: [{ url: "http://localhost:5173/", pinnedAt: 1, title: "Web app" }],
      recent: [
        { url: "https://webkit.org/", lastVisitedAt: 3 },
        { url: "https://docs.test/", lastVisitedAt: 2, title: "Docs" },
      ],
      servers: [server(5114, "/code/t4/apps/web"), server(5126, "/code/t4/apps/marketing")],
    };
    expect(
      matchAddressSuggestions(sections, " WEB ", "/code/t4").map(({ section, url }) => [
        section,
        url,
      ]),
    ).toEqual([
      ["pinned", "http://localhost:5173/"],
      ["recent", "https://webkit.org/"],
      ["server", "http://localhost:5114/"],
    ]);
    expect(matchAddressSuggestions(sections, "  ", "/code/t4")).toEqual([]);
  });

  it("offers at most six pages", () => {
    const recent = Array.from({ length: 8 }, (_, index) => ({
      url: `https://page-${index}.test/`,
      lastVisitedAt: index,
    }));
    expect(matchAddressSuggestions({ pinned: [], recent, servers: [] }, "page", null)).toHaveLength(
      6,
    );
  });
});

import { isLocalLoopbackHost, normalizeHostname } from "~/browser/browserTargetResolver";
import { browserPageKey, type BrowserHistoryEntry } from "~/browserHistoryStore";
import type { BrowserPin } from "~/browserPinStore";

export interface BrowserPageSections<Server> {
  readonly pinned: ReadonlyArray<BrowserPin>;
  readonly recent: ReadonlyArray<BrowserHistoryEntry>;
  readonly servers: ReadonlyArray<Server>;
}

/**
 * The new-tab page, the Browser pickers and the address suggestions all list pages from here, so
 * they agree. A pinned page shows only under Pinned; its history entry stays for when it is unpinned.
 */
export function deriveBrowserPageSections<Server extends { readonly requestedUrl: string }>(input: {
  readonly pins: ReadonlyArray<BrowserPin>;
  readonly history: ReadonlyArray<BrowserHistoryEntry>;
  readonly servers: ReadonlyArray<Server>;
  readonly environmentHostname: string | null;
}): BrowserPageSections<Server> {
  const pageKey = (url: string) => browserPageKey(url, input.environmentHostname);
  const historyTitles = new Map(input.history.map((entry) => [pageKey(entry.url), entry.title]));
  const pinnedKeys = new Set(input.pins.map((pin) => pageKey(pin.url)));
  const listed = (url: string) => {
    const key = pageKey(url);
    return key !== null && !pinnedKeys.has(key);
  };
  return {
    pinned: input.pins.flatMap((pin) => {
      const key = pageKey(pin.url);
      if (key === null) return [];
      const title = pin.title ?? historyTitles.get(key);
      return [title ? { ...pin, title } : pin];
    }),
    recent: input.history.filter((entry) => listed(entry.url)),
    servers: input.servers.filter((server) => listed(server.requestedUrl)),
  };
}

export function browserPageLabel(url: string): string {
  const parsed = new URL(url);
  const path = parsed.pathname === "/" ? "" : parsed.pathname;
  return `${parsed.host}${path}${parsed.search}${parsed.hash}`;
}

/** The port alone for a local page (`:5173`), otherwise the host. */
export function browserPageShortLabel(url: string): string {
  const parsed = new URL(url);
  return isLocalLoopbackHost(normalizeHostname(parsed.hostname)) && parsed.port
    ? `:${parsed.port}`
    : parsed.host;
}

/** Where a local server runs: relative to the folder that holds the project, else its last two folders. */
export function localServerFolder(cwd: string, projectRoot: string | null): string {
  const segments = (path: string) => path.split(/[\\/]+/).filter(Boolean);
  const folders = segments(cwd);
  const base = projectRoot === null ? null : segments(projectRoot).slice(0, -1);
  if (base && folders.length > base.length && base.every((part, index) => folders[index] === part))
    return folders.slice(base.length).join("/");
  return folders.slice(-2).join("/");
}

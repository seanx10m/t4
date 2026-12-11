import type { ScopedThreadRef } from "@t3tools/contracts";

import {
  BROWSER_HISTORY_MAX_ENTRIES_PER_PROJECT,
  useEnvironmentHostname,
  useThreadProjectRoot,
  useThreadRecentHistory,
} from "~/browserHistoryStore";
import { useThreadPins } from "~/browserPinStore";

import {
  type BrowserPageSections,
  browserPageLabel,
  deriveBrowserPageSections,
  localServerFolder,
} from "./browserPageSections";
import { type PreviewableServer, useDiscoveredLocalServers } from "./useDiscoveredLocalServers";

export interface AddressSuggestion {
  readonly section: "pinned" | "recent" | "server";
  readonly url: string;
  readonly title: string;
}

const ADDRESS_SUGGESTIONS_LIMIT = 6;

/** Pinned matches first, then Recent, then Local servers, by title, address, or server folder. */
export function matchAddressSuggestions(
  sections: BrowserPageSections<PreviewableServer>,
  query: string,
  projectRoot: string | null,
): ReadonlyArray<AddressSuggestion> {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const matches = (...texts: ReadonlyArray<string | null | undefined>) =>
    texts.join(" ").toLowerCase().includes(needle);
  return [
    ...sections.pinned.flatMap((pin) => {
      const label = browserPageLabel(pin.url);
      return matches(pin.title, label)
        ? [{ section: "pinned" as const, url: pin.url, title: pin.title ?? label }]
        : [];
    }),
    ...sections.recent.flatMap((entry) => {
      const label = browserPageLabel(entry.url);
      return matches(entry.title, label)
        ? [{ section: "recent" as const, url: entry.url, title: entry.title ?? label }]
        : [];
    }),
    ...sections.servers.flatMap((server) => {
      const label = browserPageLabel(server.requestedUrl);
      const folder = server.cwd ? localServerFolder(server.cwd, projectRoot) : null;
      return matches(server.processName, label, folder)
        ? [
            {
              section: "server" as const,
              url: server.requestedUrl,
              title: server.processName || label,
            },
          ]
        : [];
    }),
  ].slice(0, ADDRESS_SUGGESTIONS_LIMIT);
}

const NO_SUGGESTIONS: ReadonlyArray<AddressSuggestion> = [];

/** Local servers are scanned only while there is a query to match them against. */
export function useAddressSuggestions(input: {
  readonly threadRef: ScopedThreadRef;
  readonly configuredUrls: ReadonlyArray<string> | undefined;
  readonly query: string;
}): ReadonlyArray<AddressSuggestion> {
  const active = input.query.trim().length > 0;
  const pins = useThreadPins(input.threadRef);
  const history = useThreadRecentHistory(input.threadRef, BROWSER_HISTORY_MAX_ENTRIES_PER_PROJECT);
  const servers = useDiscoveredLocalServers({
    environmentId: active ? input.threadRef.environmentId : null,
    configuredUrls: input.configuredUrls,
  });
  const environmentHostname = useEnvironmentHostname(input.threadRef.environmentId);
  const projectRoot = useThreadProjectRoot(input.threadRef);
  if (!active) return NO_SUGGESTIONS;
  return matchAddressSuggestions(
    deriveBrowserPageSections({ pins, history, servers, environmentHostname }),
    input.query,
    projectRoot,
  );
}

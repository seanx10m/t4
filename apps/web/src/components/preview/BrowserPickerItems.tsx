import type { ScopedThreadRef } from "@t3tools/contracts";
import { T } from "gt-react";
import { History, Pin } from "lucide-react";

import {
  BROWSER_HISTORY_MAX_ENTRIES_PER_PROJECT,
  useEnvironmentHostname,
  useThreadRecentHistory,
} from "~/browserHistoryStore";
import { useThreadPins } from "~/browserPinStore";
import {
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuItemDetail,
  MenuSeparator,
} from "~/components/ui/menu";
import { useRelativeTimeState } from "~/hooks/useRelativeTimeState";

import {
  browserPageLabel,
  browserPageShortLabel,
  deriveBrowserPageSections,
} from "./browserPageSections";

export interface BrowserPickerPagesSource {
  readonly threadRef: ScopedThreadRef;
  /** Opens a new Default browser tab at the page. */
  readonly onOpenUrl: (url: string) => void;
}

const PINNED_LIMIT = 5;
const RECENT_LIMIT = 3;

/** The Browser menus' items: profiles, then the thread's pinned and recent pages. */
export function BrowserPickerItems(props: {
  readonly profiles: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  readonly pages: BrowserPickerPagesSource | undefined;
  readonly onAddBrowser: () => void;
  readonly onAddBrowserInProfile: (profileId: string) => void;
}) {
  return (
    <>
      {props.profiles.map((profile) => (
        <MenuItem key={profile.id} onClick={() => props.onAddBrowserInProfile(profile.id)}>
          <span className="min-w-0 truncate">{profile.name}</span>
        </MenuItem>
      ))}
      {props.pages ? <BrowserPickerPages {...props.pages} onOpenAll={props.onAddBrowser} /> : null}
    </>
  );
}

// Rendered inside the menu popup, so the stores are read only while a menu is open.
function BrowserPickerPages(props: BrowserPickerPagesSource & { readonly onOpenAll: () => void }) {
  const pins = useThreadPins(props.threadRef);
  const history = useThreadRecentHistory(props.threadRef, BROWSER_HISTORY_MAX_ENTRIES_PER_PROJECT);
  const environmentHostname = useEnvironmentHostname(props.threadRef.environmentId);
  const sections = deriveBrowserPageSections({ pins, history, servers: [], environmentHostname });
  const pinned = sections.pinned.slice(0, PINNED_LIMIT);
  const recent = sections.recent.slice(0, RECENT_LIMIT);
  return (
    <>
      {pinned.length > 0 || recent.length > 0 ? <MenuSeparator /> : null}
      {pinned.length > 0 ? (
        <MenuGroup>
          <MenuGroupLabel>
            <span className="flex items-center gap-1.5">
              <Pin className="size-3.5" />
              <T>Pinned</T>
            </span>
          </MenuGroupLabel>
          {pinned.map((pin) => (
            <MenuItem key={pin.url} onClick={() => props.onOpenUrl(pin.url)}>
              <span className="min-w-0 truncate">{pin.title ?? browserPageLabel(pin.url)}</span>
              <MenuItemDetail>{browserPageShortLabel(pin.url)}</MenuItemDetail>
            </MenuItem>
          ))}
        </MenuGroup>
      ) : null}
      {recent.length > 0 ? (
        <MenuGroup>
          <MenuGroupLabel>
            <span className="flex items-center gap-1.5">
              <History className="size-3.5" />
              <T>Recent</T>
            </span>
          </MenuGroupLabel>
          {recent.map((entry) => (
            <MenuItem key={entry.url} onClick={() => props.onOpenUrl(entry.url)}>
              <span className="min-w-0 truncate">{entry.title ?? browserPageLabel(entry.url)}</span>
              <MenuItemDetail>
                <CompactAge at={entry.lastVisitedAt} />
              </MenuItemDetail>
            </MenuItem>
          ))}
        </MenuGroup>
      ) : null}
      <MenuSeparator />
      <MenuItem onClick={props.onOpenAll}>
        <span className="text-muted-foreground">
          <T>All pages…</T>
        </span>
      </MenuItem>
    </>
  );
}

function CompactAge(props: { readonly at: number }) {
  const relative = useRelativeTimeState(new Date(props.at).toISOString());
  return relative.status === "relative" ? relative.value : null;
}

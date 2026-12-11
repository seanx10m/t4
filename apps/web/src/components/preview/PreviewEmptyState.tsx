import { msg, T, useGT, useMessages } from "gt-react";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { Globe, History, Pin, RadioTower, X } from "lucide-react";
import { type ReactNode, useId } from "react";

import {
  BROWSER_HISTORY_MAX_ENTRIES_PER_PROJECT,
  isValidHistoryTimestamp,
  removeUrlForThread,
  useEnvironmentHostname,
  useThreadProjectRoot,
  useThreadRecentHistory,
} from "~/browserHistoryStore";
import { pinUrlForThread, unpinUrlForThread, useThreadPins } from "~/browserPinStore";
import { RelativeTime } from "~/components/RelativeTime";
import { Button } from "~/components/ui/button";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "~/components/ui/empty";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { DiscoveryList, DiscoveryListRow } from "../ui/discovery-list";

import {
  browserPageLabel,
  deriveBrowserPageSections,
  localServerFolder,
} from "./browserPageSections";
import { PreviewFaviconIcon } from "./PreviewFaviconIcon";
import { useDiscoveredLocalServers } from "./useDiscoveredLocalServers";

interface Props {
  threadRef: ScopedThreadRef;
  configuredUrls?: ReadonlyArray<string> | undefined;
  incognito: boolean;
  onOpenUrl: (url: string) => void;
}

const RECENT_LIMIT = 8;

function Section(props: {
  readonly icon: ReactNode;
  readonly title: ReactNode;
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {props.icon}
        <h2 id={id} className="font-medium">
          {props.title}
        </h2>
      </div>
      {props.children}
    </section>
  );
}

function RowAction(props: {
  readonly label: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost-muted"
      size="icon-xs"
      aria-label={props.label}
      onClick={props.onClick}
    >
      {props.children}
    </Button>
  );
}

export function PreviewEmptyState({ threadRef, configuredUrls, incognito, onOpenUrl }: Props) {
  const gt = useGT();
  const resolve = useMessages();
  const pins = useThreadPins(threadRef);
  const history = useThreadRecentHistory(threadRef, BROWSER_HISTORY_MAX_ENTRIES_PER_PROJECT);
  const discovered = useDiscoveredLocalServers({
    environmentId: threadRef.environmentId,
    configuredUrls,
  });
  const environmentHostname = useEnvironmentHostname(threadRef.environmentId);
  const projectRoot = useThreadProjectRoot(threadRef);
  const { pinned, recent, servers } = deriveBrowserPageSections({
    pins,
    history,
    servers: discovered,
    environmentHostname,
  });
  const recents = recent.slice(0, RECENT_LIMIT);
  const incognitoNote = <T>Incognito. Pages you open here are not added to Recent.</T>;

  if (pinned.length === 0 && recents.length === 0 && servers.length === 0) {
    return (
      <Empty>
        <EmptyMedia variant="icon">
          <Globe className="size-4.5 text-muted-foreground" />
        </EmptyMedia>
        <EmptyTitle>
          <T>No preview yet</T>
        </EmptyTitle>
        <EmptyDescription>
          <T>
            Type a URL above, or run a dev script. Local servers this thread starts will show up
            here automatically.
          </T>
        </EmptyDescription>
        {incognito ? <EmptyDescription>{incognitoNote}</EmptyDescription> : null}
      </Empty>
    );
  }

  return (
    <div className="scrollbar-gutter-both flex h-full min-h-0 overflow-y-auto px-5 py-8">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
        {incognito ? <p className="px-1 text-xs text-muted-foreground">{incognitoNote}</p> : null}
        {pinned.length > 0 ? (
          <Section icon={<Pin className="size-4 shrink-0" />} title={<T>Pinned</T>}>
            <DiscoveryList>
              {pinned.map((pin) => {
                const label = browserPageLabel(pin.url);
                return (
                  <DiscoveryListRow
                    key={pin.url}
                    onClick={() => onOpenUrl(pin.url)}
                    icon={<PreviewFaviconIcon threadRef={threadRef} url={pin.url} />}
                    title={pin.title ?? label}
                    description={label}
                    actions={
                      <RowAction
                        label={gt("Unpin")}
                        onClick={() => unpinUrlForThread(threadRef, pin.url)}
                      >
                        <X />
                      </RowAction>
                    }
                  />
                );
              })}
            </DiscoveryList>
          </Section>
        ) : null}
        {recents.length > 0 ? (
          <Section icon={<History className="size-4 shrink-0" />} title={<T>Recent</T>}>
            <DiscoveryList>
              {recents.map((entry) => {
                const label = browserPageLabel(entry.url);
                const visitedAt = isValidHistoryTimestamp(entry.lastVisitedAt) ? (
                  <RelativeTime timestamp={new Date(entry.lastVisitedAt).toISOString()} />
                ) : null;
                return (
                  <DiscoveryListRow
                    key={entry.url}
                    onClick={() => onOpenUrl(entry.url)}
                    icon={<PreviewFaviconIcon threadRef={threadRef} url={entry.url} />}
                    title={entry.title ?? label}
                    description={
                      <>
                        {entry.title ? `${label} · ` : ""}
                        {visitedAt}
                      </>
                    }
                    actions={
                      <>
                        <RowAction
                          label={gt("Pin")}
                          onClick={() => pinUrlForThread(threadRef, entry.url, entry.title)}
                        >
                          <Pin />
                        </RowAction>
                        <RowAction
                          label={gt("Remove from Recent")}
                          onClick={() => removeUrlForThread(threadRef, entry.url)}
                        >
                          <X />
                        </RowAction>
                      </>
                    }
                  />
                );
              })}
            </DiscoveryList>
          </Section>
        ) : null}
        {servers.length > 0 ? (
          <Section icon={<RadioTower className="size-4 shrink-0" />} title={<T>Local servers</T>}>
            <DiscoveryList>
              {servers.map((server) => (
                <DiscoveryListRow
                  key={`${server.host}:${server.port}`}
                  onClick={() => onOpenUrl(server.requestedUrl)}
                  icon={<PreviewFaviconIcon threadRef={threadRef} url={server.requestedUrl} />}
                  title={
                    server.processName ||
                    resolve(msg("Listening", { $context: "a local server is listening on a port" }))
                  }
                  detail={
                    server.cwd ? (
                      <Tooltip>
                        <TooltipTrigger render={<span />}>
                          {localServerFolder(server.cwd, projectRoot)}
                        </TooltipTrigger>
                        <TooltipPopup>{server.cwd}</TooltipPopup>
                      </Tooltip>
                    ) : null
                  }
                  description={`${server.host}:${server.port}`}
                  actions={
                    <RowAction
                      label={gt("Pin")}
                      onClick={() => pinUrlForThread(threadRef, server.requestedUrl)}
                    >
                      <Pin />
                    </RowAction>
                  }
                />
              ))}
            </DiscoveryList>
            <p className="px-1 text-xs text-muted-foreground">
              <T>Select a live local server to open it in this browser tab.</T>
            </p>
          </Section>
        ) : null}
      </div>
    </div>
  );
}

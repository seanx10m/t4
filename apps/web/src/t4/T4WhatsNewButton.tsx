import { T, useGT, useMessages } from "gt-react";
import { ExternalLinkIcon, MegaphoneIcon } from "lucide-react";
import { memo, useState } from "react";

import { Popover, PopoverPopup, PopoverTrigger } from "../components/ui/popover";
import { SidebarMenuButton, SidebarMenuItem } from "../components/ui/sidebar";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../components/ui/tooltip";
import {
  T4_WHATS_NEW,
  T4_WHATS_NEW_SEEN_KEY,
  t4PullRequestUrl,
  unseenT4WhatsNew,
} from "./whatsNew";

function readSeenIds(): ReadonlySet<string> {
  try {
    const raw = window.localStorage.getItem(T4_WHATS_NEW_SEEN_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function writeSeenIds(ids: ReadonlyArray<string>): void {
  try {
    window.localStorage.setItem(T4_WHATS_NEW_SEEN_KEY, JSON.stringify(ids));
  } catch {
    // A blocked store only means the dot shows again next time.
  }
}

function openExternal(url: string): void {
  const bridge = window.desktopBridge;
  if (bridge) {
    void bridge.openExternal(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

/** t4 fork: sidebar button, left of the update control, listing what T4 adds over T3. */
export const T4WhatsNewButton = memo(function T4WhatsNewButton() {
  const gt = useGT();
  const m = useMessages();
  const label = gt("What's new in T4");
  const [seenIds, setSeenIds] = useState(readSeenIds);
  const [open, setOpen] = useState(false);
  const unseen = unseenT4WhatsNew(T4_WHATS_NEW, seenIds);
  const newIds = new Set(unseen.map((entry) => entry.id));

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    // Mark everything seen on close, so the "New" tags stay visible while reading.
    if (!next && unseen.length > 0) {
      const ids = T4_WHATS_NEW.map((entry) => entry.id);
      writeSeenIds(ids);
      setSeenIds(new Set(ids));
    }
  };

  return (
    // ml-auto pins it right; [&+*]:ml-0 drops the update control's own ml-auto so the two
    // auto margins don't split the free space and the button sits directly left of it.
    <SidebarMenuItem className="ml-auto shrink-0 [&+*]:ml-0">
      <Popover open={open} onOpenChange={handleOpenChange}>
        <Tooltip>
          <TooltipTrigger
            render={
              <PopoverTrigger
                render={
                  <SidebarMenuButton
                    aria-label={
                      unseen.length > 0
                        ? gt("{label}, {count} new", { label, count: unseen.length })
                        : label
                    }
                    className="relative"
                    size="icon"
                  />
                }
              />
            }
          >
            <MegaphoneIcon />
            {unseen.length > 0 ? (
              <span
                aria-hidden
                className="absolute top-1 right-1 size-1.5 rounded-full bg-success"
              />
            ) : null}
          </TooltipTrigger>
          <TooltipPopup side="top">{label}</TooltipPopup>
        </Tooltip>
        <PopoverPopup align="end" aria-label={label} side="top">
          <div className="flex max-h-[min(28rem,calc(100vh-6rem))] w-[min(22rem,calc(100vw-2rem))] flex-col text-left">
            <div className="shrink-0 px-1">
              <div className="text-sm leading-5 font-medium">{label}</div>
              <div className="mt-0.5 text-xs leading-4 text-muted-foreground">
                <T>Features T4 has that T3 does not.</T>
              </div>
            </div>
            <ul className="mt-3 min-h-0 space-y-3 overflow-y-auto px-1 pb-1">
              {T4_WHATS_NEW.map((entry) => (
                <li key={entry.id}>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xs leading-5 font-semibold text-foreground">
                      {m(entry.title)}
                    </span>
                    {newIds.has(entry.id) ? (
                      <span className="rounded-sm bg-success/15 px-1 text-3xs leading-4 font-medium text-success-foreground">
                        <T>New</T>
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs leading-5 text-popover-foreground/90">{m(entry.detail)}</p>
                  <a
                    className="inline-flex items-center gap-1 rounded-sm text-xs leading-5 text-muted-foreground underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    href={t4PullRequestUrl(entry.pr)}
                    onClick={(event) => {
                      event.preventDefault();
                      openExternal(t4PullRequestUrl(entry.pr));
                    }}
                  >
                    t4#{entry.pr}
                    <ExternalLinkIcon aria-hidden className="size-3 shrink-0" strokeWidth={2} />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </PopoverPopup>
      </Popover>
    </SidebarMenuItem>
  );
});

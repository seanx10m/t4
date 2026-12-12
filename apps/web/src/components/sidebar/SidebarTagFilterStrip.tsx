import type { ThreadTagChip } from "@t3tools/client-runtime/state/thread-tags";
import { useGT } from "gt-react";
import { XIcon } from "lucide-react";

import { cn } from "~/lib/utils";
import { Button } from "../ui/button";
import { THREAD_TAG_STYLES } from "./ThreadTagChips";

/**
 * The tags the sidebar is filtered to, one removable chip each, with a single control that
 * clears them all. It shows only while a tag filter is on, so the filter is never invisible.
 */
export function SidebarTagFilterStrip(props: {
  readonly tags: ReadonlyArray<ThreadTagChip>;
  readonly onRemove: (tag: string) => void;
  readonly onClear: () => void;
}) {
  const gt = useGT();
  return (
    <div
      role="group"
      aria-label={gt("Tag filter")}
      data-testid="sidebar-tag-filter"
      className="flex items-start gap-1 px-2 pt-1.5"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
        {props.tags.map((tag) => (
          <button
            key={tag.name}
            type="button"
            aria-label={gt("Stop filtering by {tag}", { tag: tag.name })}
            onClick={() => props.onRemove(tag.name)}
            className={cn(
              "inline-flex h-5 max-w-full min-w-0 cursor-pointer items-center gap-1 rounded-sm ps-1.5 pe-1 font-medium text-2xs leading-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              tag.color === null
                ? "bg-muted text-muted-foreground"
                : THREAD_TAG_STYLES[tag.color].chip,
            )}
          >
            <span className="truncate">{tag.name}</span>
            <XIcon aria-hidden className="size-3 shrink-0 opacity-70" />
          </button>
        ))}
      </div>
      <Button
        type="button"
        size="micro"
        variant="ghost-muted"
        className="shrink-0"
        onClick={props.onClear}
      >
        {gt("Clear", { $context: "remove the active tag filter" })}
      </Button>
    </div>
  );
}

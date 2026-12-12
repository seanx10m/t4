import type { ThreadTagColor } from "@t3tools/contracts";
import {
  splitThreadTagChips,
  THREAD_TAG_CHIP_LIMIT,
  type ThreadTagChip as ThreadTagChipValue,
} from "@t3tools/client-runtime/state/thread-tags";
import { useGT } from "gt-react";

import { cn } from "~/lib/utils";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";

// Literal class strings so Tailwind can see every one.
export const THREAD_TAG_STYLES: Record<
  ThreadTagColor,
  { readonly chip: string; readonly dot: string }
> = {
  gray: { chip: "bg-tag-gray/15 text-tag-gray", dot: "bg-tag-gray" },
  red: { chip: "bg-tag-red/15 text-tag-red", dot: "bg-tag-red" },
  orange: { chip: "bg-tag-orange/15 text-tag-orange", dot: "bg-tag-orange" },
  yellow: { chip: "bg-tag-yellow/15 text-tag-yellow", dot: "bg-tag-yellow" },
  green: { chip: "bg-tag-green/15 text-tag-green", dot: "bg-tag-green" },
  teal: { chip: "bg-tag-teal/15 text-tag-teal", dot: "bg-tag-teal" },
  blue: { chip: "bg-tag-blue/15 text-tag-blue", dot: "bg-tag-blue" },
  violet: { chip: "bg-tag-violet/15 text-tag-violet", dot: "bg-tag-violet" },
  pink: { chip: "bg-tag-pink/15 text-tag-pink", dot: "bg-tag-pink" },
};

const UNCATALOGED_STYLE = {
  chip: "bg-muted text-muted-foreground",
  dot: "bg-muted-foreground/60",
} as const;

function styleFor(color: ThreadTagColor | null) {
  return color === null ? UNCATALOGED_STYLE : THREAD_TAG_STYLES[color];
}

const CHIP_CLASS_NAME =
  "inline-flex h-4 min-w-0 shrink items-center rounded-sm px-1 font-medium text-2xs leading-none";

/** The color swatch menus and settings put beside a tag name. */
export function ThreadTagDot(props: {
  readonly color: ThreadTagColor | null;
  readonly className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn("size-2 shrink-0 rounded-full", styleFor(props.color).dot, props.className)}
    />
  );
}

function ThreadTagChip(props: { readonly chip: ThreadTagChipValue }) {
  return (
    <span className={cn(CHIP_CLASS_NAME, styleFor(props.chip.color).chip)}>
      <span className="truncate">{props.chip.name}</span>
    </span>
  );
}

/**
 * Up to `limit` chips, then a "+N" chip whose tooltip names the rest. The chips shrink and
 * truncate before they push anything else off the row. Renders nothing for a thread without tags.
 */
export function ThreadTagChips(props: {
  readonly chips: ReadonlyArray<ThreadTagChipValue>;
  readonly limit?: number;
  readonly className?: string;
}) {
  const gt = useGT();
  if (props.chips.length === 0) return null;
  const { shown, hidden } = splitThreadTagChips(props.chips, props.limit ?? THREAD_TAG_CHIP_LIMIT);
  return (
    <span
      role="group"
      aria-label={gt("Tags: {tags}", { tags: props.chips.map((chip) => chip.name).join(", ") })}
      className={cn(
        "flex min-w-0 shrink-[0.2] items-center gap-1 overflow-hidden",
        props.className,
      )}
    >
      {shown.map((chip) => (
        <ThreadTagChip key={chip.name} chip={chip} />
      ))}
      {hidden.length > 0 ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <span
                aria-hidden
                className={cn(
                  CHIP_CLASS_NAME,
                  "shrink-0 bg-muted tabular-nums text-muted-foreground",
                )}
              />
            }
          >
            +{hidden.length}
          </TooltipTrigger>
          <TooltipPopup side="top">{hidden.map((chip) => chip.name).join(", ")}</TooltipPopup>
        </Tooltip>
      ) : null}
    </span>
  );
}

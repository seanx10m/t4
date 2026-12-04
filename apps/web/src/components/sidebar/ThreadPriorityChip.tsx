import type { ThreadPriority } from "@t3tools/contracts";
import { useGT } from "gt-react";

import { cn } from "~/lib/utils";
import { THREAD_PRIORITIES, threadPriorityLabel } from "../threadActionMenu.logic";
import {
  Menu,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuTrigger,
} from "../ui/menu";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";

// Literal class strings so Tailwind can see every one.
const PRIORITY_STYLES: Record<
  ThreadPriority,
  { readonly chip: string; readonly outline: string; readonly dot: string }
> = {
  0: {
    chip: "bg-priority-p0/15 text-priority-p0",
    outline: "ring-priority-p0/65",
    dot: "bg-priority-p0",
  },
  1: {
    chip: "bg-priority-p1/15 text-priority-p1",
    outline: "ring-priority-p1/65",
    dot: "bg-priority-p1",
  },
  2: {
    chip: "bg-priority-p2/15 text-priority-p2",
    outline: "ring-priority-p2/65",
    dot: "bg-priority-p2",
  },
  3: {
    chip: "bg-priority-p3/15 text-priority-p3",
    outline: "ring-priority-p3/65",
    dot: "bg-priority-p3",
  },
};

type PriorityMenuValue = `${ThreadPriority}` | "none";

function toMenuValue(priority: ThreadPriority | null): PriorityMenuValue {
  return priority === null ? "none" : `${priority}`;
}

function fromMenuValue(value: unknown): ThreadPriority | null {
  return THREAD_PRIORITIES.find((priority) => `${priority}` === value) ?? null;
}

/** An inset ring over the row surface, so it never shifts layout or fights the row's own ring. */
export function ThreadPriorityOutline(props: { readonly priority: ThreadPriority }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 z-20 rounded-[inherit] ring-1 ring-inset",
        PRIORITY_STYLES[props.priority].outline,
      )}
    />
  );
}

export function ThreadPriorityChip(props: {
  readonly priority: ThreadPriority;
  readonly onChange: ((priority: ThreadPriority | null) => void) | null;
}) {
  const gt = useGT();
  const label = threadPriorityLabel(props.priority);
  const chipClassName = cn(
    "inline-flex h-4 shrink-0 items-center rounded-sm px-1 font-semibold text-2xs leading-none tabular-nums",
    PRIORITY_STYLES[props.priority].chip,
  );
  const { onChange } = props;
  if (onChange === null) {
    return (
      <span role="img" aria-label={gt("Priority {label}", { label })} className={chipClassName}>
        {label}
      </span>
    );
  }
  return (
    <Menu>
      <Tooltip
        // Closing the menu returns focus to the chip, which would pin the tooltip over the row above.
        onOpenChange={(open, details) => {
          if (open && details.reason === "trigger-focus") details.cancel();
        }}
      >
        <TooltipTrigger
          render={
            <MenuTrigger
              render={
                <button
                  type="button"
                  aria-label={gt("Priority {label}. Change priority", { label })}
                  onClick={(event) => event.stopPropagation()}
                  onDoubleClick={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                  className={cn(
                    chipClassName,
                    "cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  )}
                />
              }
            />
          }
        >
          {label}
        </TooltipTrigger>
        <TooltipPopup>{gt("Change priority")}</TooltipPopup>
      </Tooltip>
      <MenuPopup side="bottom" align="start">
        <MenuRadioGroup
          value={toMenuValue(props.priority)}
          onValueChange={(value) => onChange(fromMenuValue(value))}
        >
          {[...THREAD_PRIORITIES, null].map((priority) => (
            <MenuRadioItem
              key={toMenuValue(priority)}
              value={toMenuValue(priority)}
              closeOnClick
              onClick={(event) => event.stopPropagation()}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    priority === null
                      ? "border border-muted-foreground/60"
                      : PRIORITY_STYLES[priority].dot,
                  )}
                />
                <span className="min-w-0 flex-1">
                  {priority === null ? gt("None") : threadPriorityLabel(priority)}
                </span>
                <MenuRadioItemIndicator />
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuPopup>
    </Menu>
  );
}

import type { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { MessageSquarePlusIcon } from "lucide-react";
import { useGT } from "gt-react";
import { useState } from "react";

import { Button } from "~/components/ui/button";
import { Popover, PopoverPopup } from "~/components/ui/popover";
import { Textarea } from "~/components/ui/textarea";

/**
 * The note editor for text selected in rendered content: the quote, a note, and "Add to
 * composer". With `editing` off it shows only the Comment button that starts the note.
 */
export function SelectionCommentPopover(props: {
  /** Where the selection is on screen; null keeps the popover closed. */
  readonly anchor: PopoverPrimitive.Positioner.Props["anchor"] | null;
  readonly quote: string;
  readonly align?: "start" | "center";
  readonly editing: boolean;
  /** Starts the note from the Comment button; unused once `editing`. */
  readonly onEdit?: () => void;
  readonly onSubmit: (note: string) => void;
  readonly onClose: () => void;
}) {
  const gt = useGT();
  const [note, setNote] = useState("");

  const close = () => {
    setNote("");
    props.onClose();
  };
  const submit = () => {
    if (note.trim().length === 0) return;
    props.onSubmit(note);
    close();
  };

  return (
    <Popover
      open={props.anchor !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <PopoverPopup
        anchor={props.anchor}
        side="bottom"
        align={props.align ?? "center"}
        width={props.editing ? "md" : "auto"}
        padding="compact"
        initialFocus={props.editing}
      >
        {props.editing ? (
          <form
            className="flex w-full flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <blockquote className="line-clamp-3 border-s-2 border-border ps-2 text-xs text-muted-foreground">
              {props.quote.trim()}
            </blockquote>
            <Textarea
              autoFocus
              aria-label={gt("Comment")}
              placeholder={gt("Add a comment for the agent")}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  submit();
                }
              }}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" size="xs" variant="ghost" onClick={close}>
                {gt("Cancel")}
              </Button>
              <Button type="submit" size="xs" disabled={note.trim().length === 0}>
                {gt("Add to composer")}
              </Button>
            </div>
          </form>
        ) : (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            // Keeps the text selected while the button takes the click.
            onMouseDown={(event) => event.preventDefault()}
            onClick={props.onEdit}
          >
            <MessageSquarePlusIcon />
            {gt("Comment")}
          </Button>
        )}
      </PopoverPopup>
    </Popover>
  );
}

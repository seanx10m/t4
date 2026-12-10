import type { ScopedThreadRef } from "@t3tools/contracts";
import { MessageSquarePlusIcon } from "lucide-react";
import { useGT } from "gt-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "~/components/ui/button";
import { Popover, PopoverPopup } from "~/components/ui/popover";
import { Textarea } from "~/components/ui/textarea";
import { useClientSettings } from "~/hooks/useSettings";
import { randomUUID } from "~/lib/utils";
import { type DraftId, useComposerDraftStore } from "~/composerDraftStore";

import { buildMarkdownSelectionComment } from "./markdownSelectionComment";

interface PendingSelection {
  readonly text: string;
  readonly range: Range;
  readonly editing: boolean;
}

/** Select text in rendered markdown, add a note, and it joins the composer as a file comment. */
export function RenderedMarkdownComments(props: {
  readonly relativePath: string;
  readonly contents: string;
  readonly composerDraftTarget: ScopedThreadRef | DraftId;
  readonly children: ReactNode;
}) {
  const gt = useGT();
  const enabled = useClientSettings((settings) => settings.markdownCommentsEnabled);
  const addReviewComment = useComposerDraftStore((store) => store.addReviewComment);
  const containerRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<PendingSelection | null>(null);
  const [note, setNote] = useState("");
  const editing = pending?.editing === true;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the document selection lives outside React; a collapsed selection dismisses the button.
  useEffect(() => {
    if (!enabled || pending === null || editing) return;
    const dismiss = () => setPending(null);
    const onSelectionChange = () => {
      if (window.getSelection()?.isCollapsed !== false) dismiss();
    };
    document.addEventListener("selectionchange", onSelectionChange);
    document.addEventListener("scroll", dismiss, true);
    return () => {
      document.removeEventListener("selectionchange", onSelectionChange);
      document.removeEventListener("scroll", dismiss, true);
    };
  }, [enabled, pending, editing]);

  if (!enabled) return <>{props.children}</>;

  const captureSelection = () => {
    const selection = window.getSelection();
    const container = containerRef.current;
    if (!selection || selection.isCollapsed || selection.rangeCount === 0 || !container) return;
    const range = selection.getRangeAt(0);
    const text = selection.toString();
    if (text.trim().length === 0 || !container.contains(range.commonAncestorContainer)) return;
    setPending({ text, range: range.cloneRange(), editing: false });
  };

  const close = () => {
    setPending(null);
    setNote("");
  };

  const submit = () => {
    if (pending === null || note.trim().length === 0) return;
    addReviewComment(
      props.composerDraftTarget,
      buildMarkdownSelectionComment({
        id: randomUUID(),
        filePath: props.relativePath,
        contents: props.contents,
        selectedText: pending.text,
        note,
      }),
    );
    window.getSelection()?.removeAllRanges();
    close();
  };

  return (
    <div ref={containerRef} onPointerUp={captureSelection} onKeyUp={captureSelection}>
      {props.children}
      <Popover
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <PopoverPopup
          anchor={
            pending
              ? { getBoundingClientRect: () => pending.range.getBoundingClientRect() }
              : undefined
          }
          side="bottom"
          width={editing ? "md" : "auto"}
          padding="compact"
          initialFocus={editing}
        >
          {editing ? (
            <form
              className="flex w-full flex-col gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <blockquote className="line-clamp-3 border-s-2 border-border ps-2 text-xs text-muted-foreground">
                {pending?.text.trim()}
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
              onClick={() =>
                setPending((current) => (current ? { ...current, editing: true } : current))
              }
            >
              <MessageSquarePlusIcon />
              {gt("Comment")}
            </Button>
          )}
        </PopoverPopup>
      </Popover>
    </div>
  );
}

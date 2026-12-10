import type { ScopedThreadRef } from "@t3tools/contracts";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { SelectionCommentPopover } from "~/components/SelectionCommentPopover";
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
  const enabled = useClientSettings((settings) => settings.markdownCommentsEnabled);
  const addReviewComment = useComposerDraftStore((store) => store.addReviewComment);
  const containerRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<PendingSelection | null>(null);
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

  return (
    <div ref={containerRef} onPointerUp={captureSelection} onKeyUp={captureSelection}>
      {props.children}
      <SelectionCommentPopover
        anchor={
          pending ? { getBoundingClientRect: () => pending.range.getBoundingClientRect() } : null
        }
        quote={pending?.text ?? ""}
        editing={editing}
        onEdit={() => setPending((current) => (current ? { ...current, editing: true } : current))}
        onSubmit={(note) => {
          if (pending === null) return;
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
        }}
        onClose={() => setPending(null)}
      />
    </div>
  );
}

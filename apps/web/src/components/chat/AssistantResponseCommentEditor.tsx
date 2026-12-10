import type { AssistantCitation, MessageId } from "@t3tools/contracts";
import { useEffect, useEffectEvent } from "react";

import {
  assistantSourcePopupAnchor,
  type AssistantCitationSourceAnchor,
} from "~/lib/assistantTextSelection";
import { randomUUID } from "~/lib/utils";
import type { ReviewCommentContext } from "~/reviewCommentContext";

import { buildResponseSelectionComment } from "../files/markdownSelectionComment";
import { SelectionCommentPopover } from "../SelectionCommentPopover";
import { observeAssistantCitationCommentSource } from "./AssistantCitationSource";

/** The note editor for text selected in an assistant response; the quote stays highlighted while it is open. */
export function AssistantResponseCommentEditor({
  citation,
  sourceAnchor,
  getResponseText,
  onComment,
  onClose,
}: {
  citation: AssistantCitation;
  sourceAnchor: AssistantCitationSourceAnchor;
  getResponseText: (messageId: MessageId) => string | null;
  onComment: (comment: ReviewCommentContext) => void;
  onClose: () => void;
}) {
  const close = useEffectEvent(onClose);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- observes the response DOM while the editor is open and closes it when the quoted text goes away
  useEffect(
    () =>
      observeAssistantCitationCommentSource({
        anchor: sourceAnchor,
        citation,
        onUnavailable: close,
      }),
    [citation, sourceAnchor],
  );

  return (
    <SelectionCommentPopover
      anchor={assistantSourcePopupAnchor(sourceAnchor)}
      quote={citation.text}
      align="start"
      editing
      onSubmit={(note) => {
        onComment(
          buildResponseSelectionComment({
            id: randomUUID(),
            messageText: getResponseText(citation.messageId) ?? "",
            selectedText: citation.text,
            note,
          }),
        );
        window.getSelection()?.removeAllRanges();
      }}
      onClose={onClose}
    />
  );
}

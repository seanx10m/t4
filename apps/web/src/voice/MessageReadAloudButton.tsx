import { useGT } from "gt-react";
import { memo } from "react";
import { SquareIcon, Volume2Icon } from "lucide-react";

import { Button } from "../components/ui/button";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../components/ui/tooltip";
import { useFeature } from "../state/features";
import { useReadAloudEngine } from "./readAloud";
import { readAloud, useReadAloudSpeaking } from "./readAloudRuntime";

/** t4 fork: speaker button on an assistant message. Renders nothing when speech is unavailable. */
export const MessageReadAloudButton = memo(function MessageReadAloudButton(props: {
  messageId: string;
  text: string;
}) {
  const gt = useGT();
  const enabled = useFeature("voice.readAloud");
  const speaking = useReadAloudSpeaking(props.messageId);
  useReadAloudEngine();
  if (!enabled || !readAloud.isAvailable() || props.text.trim() === "") return null;

  const label = speaking ? gt("Stop reading aloud") : gt("Read aloud");
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label={label}
            aria-pressed={speaking}
            onClick={() => readAloud.toggle(props.messageId, props.text)}
            type="button"
            size="icon-xs"
            variant="ghost-muted"
          />
        }
      >
        {speaking ? (
          <SquareIcon className="size-3 text-primary" />
        ) : (
          <Volume2Icon className="size-3" />
        )}
      </TooltipTrigger>
      <TooltipPopup>
        <p>{label}</p>
      </TooltipPopup>
    </Tooltip>
  );
});

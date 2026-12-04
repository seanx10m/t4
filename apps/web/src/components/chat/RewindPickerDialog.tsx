import type { MessageId, ResolvedKeybindingsConfig } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { HistoryIcon } from "lucide-react";
import { useState } from "react";
import type { CommandPaletteActionItem } from "../CommandPalette.logic";
import { CommandPaletteContent } from "../CommandPaletteContent";
import { CommandPaletteResults } from "../CommandPaletteResults";
import { CommandDialog, CommandDialogPopup } from "../ui/command";
import type { RewindPickerItem } from "./rewindPicker";

/** Pick an earlier user message to rewind to, the same path as "Edit from here". */
export function RewindPickerDialog(props: {
  readonly open: boolean;
  readonly items: ReadonlyArray<RewindPickerItem>;
  /** Rewinding is unavailable while a turn runs or a revert is in flight. */
  readonly disabled: boolean;
  readonly keybindings: ResolvedKeybindingsConfig;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSelect: (turnCount: number, messageId: MessageId) => void;
}) {
  const gt = useGT();
  const [query, setQuery] = useState("");
  const [highlightedItemValue, setHighlightedItemValue] = useState<string | null>(null);
  const { onSelect } = props;
  const onOpenChange = (open: boolean) => {
    if (!open) {
      setQuery("");
      setHighlightedItemValue(null);
    }
    props.onOpenChange(open);
  };
  const actionItems: CommandPaletteActionItem[] = props.items.map((item) => ({
    kind: "action",
    value: `rewind:${item.messageId}`,
    searchTerms: [item.preview],
    title: item.preview,
    icon: <HistoryIcon className="size-4 text-muted-foreground" />,
    disabled: props.disabled,
    run: async () => onSelect(item.turnCount, item.messageId),
  }));
  return (
    <CommandDialog open={props.open} onOpenChange={onOpenChange}>
      {props.open ? (
        <CommandDialogPopup
          aria-label={gt("Rewind to an earlier message")}
          className="overflow-hidden"
          onBackdropPointerDown={() => onOpenChange(false)}
        >
          <CommandPaletteContent
            aria-label={gt("Rewind to an earlier message")}
            autoHighlight="always"
            escapeLabel={gt("Close")}
            footerActionLabel={gt("Rewind here")}
            inputProps={{ placeholder: gt("Rewind to an earlier message…") }}
            mode="none"
            onItemHighlighted={(value) =>
              setHighlightedItemValue(typeof value === "string" ? value : null)
            }
            onValueChange={(value) => {
              setHighlightedItemValue(null);
              setQuery(value);
            }}
            panelSize="list"
            testId="rewind-picker"
            value={query}
          >
            <CommandPaletteResults
              groups={
                actionItems.length > 0
                  ? [
                      {
                        value: "rewind-messages",
                        label: props.disabled
                          ? gt("Wait for the turn to stop to rewind")
                          : gt("Earlier messages"),
                        items: actionItems,
                      },
                    ]
                  : []
              }
              highlightedItemValue={highlightedItemValue}
              isActionsOnly={false}
              keybindings={props.keybindings}
              onExecuteItem={(item) => {
                if (item.kind !== "action" || item.disabled === true) return;
                onOpenChange(false);
                void item.run();
              }}
              emptyStateMessage={gt("No earlier messages can be rewound to.")}
            />
          </CommandPaletteContent>
        </CommandDialogPopup>
      ) : null}
    </CommandDialog>
  );
}

import { THREAD_TAG_COLORS, type ThreadTagColor } from "@t3tools/contracts";
import { msg, T, useGT, useMessages } from "gt-react";
import { ChevronDownIcon, ChevronUpIcon, PlusIcon, XIcon } from "lucide-react";
import { useState } from "react";

import { ThreadTagDot } from "../sidebar/ThreadTagChips";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { SettingsRow } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";
import {
  addThreadTag,
  checkNewThreadTagName,
  moveThreadTag,
  nextThreadTagColor,
  recolorThreadTag,
  removeThreadTag,
} from "./ThreadTagsSettings.logic";
import { useScopedSettings, useUpdateScopedSettings } from "./useScopedSettings";

const COLOR_LABELS: Record<ThreadTagColor, string> = {
  gray: msg("Gray"),
  red: msg("Red"),
  orange: msg("Orange"),
  yellow: msg("Yellow"),
  green: msg("Green"),
  teal: msg("Teal"),
  blue: msg("Blue"),
  violet: msg("Violet"),
  pink: msg("Pink"),
};

function isThreadTagColor(value: unknown): value is ThreadTagColor {
  return THREAD_TAG_COLORS.some((color) => color === value);
}

function TagColorSelect(props: {
  readonly value: ThreadTagColor;
  readonly ariaLabel: string;
  readonly onChange: (color: ThreadTagColor) => void;
}) {
  const m = useMessages();
  return (
    <Select
      value={props.value}
      items={Object.fromEntries(THREAD_TAG_COLORS.map((color) => [color, m(COLOR_LABELS[color])]))}
      onValueChange={(value) => {
        if (isThreadTagColor(value)) props.onChange(value);
      }}
    >
      <SelectTrigger size="sm" className="w-32 shrink-0" aria-label={props.ariaLabel}>
        <SelectValue>
          <span className="flex min-w-0 items-center gap-2">
            <ThreadTagDot color={props.value} />
            <span className="truncate">{m(COLOR_LABELS[props.value])}</span>
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectPopup>
        {THREAD_TAG_COLORS.map((color) => (
          <SelectItem hideIndicator key={color} value={color}>
            <span className="flex min-w-0 items-center gap-2">
              <ThreadTagDot color={color} />
              {m(COLOR_LABELS[color])}
            </span>
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}

/**
 * The tags a thread can carry, defined once per environment. Each edit writes the whole list,
 * built from what the page shows, which already includes saves still in flight.
 */
export function ThreadTagsRow() {
  const gt = useGT();
  const searchableSetting = useSearchableSetting();
  const settings = useScopedSettings();
  const updateSettings = useUpdateScopedSettings();
  const catalog = settings.threadTagCatalog;
  const [draft, setDraft] = useState("");
  const [chosenColor, setChosenColor] = useState<ThreadTagColor | null>(null);
  const newColor = chosenColor ?? nextThreadTagColor(catalog);
  const check = checkNewThreadTagName(draft, catalog);
  const save = (threadTagCatalog: typeof catalog) => updateSettings({ threadTagCatalog });
  const submit = () => {
    if (check.status !== "ok") return;
    save(addThreadTag(catalog, check.name, newColor));
    setDraft("");
    setChosenColor(null);
  };
  const problem =
    check.status === "duplicate"
      ? gt("That tag already exists.")
      : check.status === "invalid"
        ? gt("Use up to 64 characters on one line.")
        : check.status === "full"
          ? gt("Delete a tag before adding another.")
          : null;

  return (
    <SettingsRow
      serverScoped
      settingKeys={["threadTagCatalog"]}
      {...searchableSetting("thread-tags")}
      description={gt(
        "The tags you can put on a thread, each with a color. A thread keeps a tag you delete here and shows it in gray.",
      )}
    >
      <div className="flex flex-col gap-1.5 pt-3 pb-2">
        {catalog.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            <T>No tags yet. Add one below, then put it on a thread from its menu.</T>
          </p>
        ) : null}
        {catalog.map((definition, index) => (
          <div
            key={definition.name}
            role="group"
            aria-label={definition.name}
            className="flex items-center gap-2"
          >
            <TagColorSelect
              value={definition.color}
              ariaLabel={gt("Color of {tag}", { tag: definition.name })}
              onChange={(color) => save(recolorThreadTag(catalog, definition.name, color))}
            />
            <span className="min-w-0 flex-1 truncate text-sm">{definition.name}</span>
            <Button
              variant="ghost-muted"
              size="icon-sm"
              aria-label={gt("Move {tag} up", { tag: definition.name })}
              disabled={index === 0}
              onClick={() => save(moveThreadTag(catalog, definition.name, -1))}
            >
              <ChevronUpIcon />
            </Button>
            <Button
              variant="ghost-muted"
              size="icon-sm"
              aria-label={gt("Move {tag} down", { tag: definition.name })}
              disabled={index === catalog.length - 1}
              onClick={() => save(moveThreadTag(catalog, definition.name, 1))}
            >
              <ChevronDownIcon />
            </Button>
            <Button
              variant="ghost-destructive"
              size="icon-sm"
              aria-label={gt("Delete tag {tag}", { tag: definition.name })}
              onClick={() => save(removeThreadTag(catalog, definition.name))}
            >
              <XIcon />
            </Button>
          </div>
        ))}
        <form
          className="flex items-center gap-2 pt-1"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <TagColorSelect
            value={newColor}
            ariaLabel={gt("Color of the new tag")}
            onChange={setChosenColor}
          />
          <Input
            nativeInput
            size="sm"
            className="min-w-0 flex-1"
            aria-label={gt("New tag name")}
            placeholder={gt("New tag")}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button type="submit" variant="outline" size="sm" disabled={check.status !== "ok"}>
            <PlusIcon />
            <T>Add</T>
          </Button>
        </form>
        {problem === null ? null : (
          <p role="alert" className="text-xs text-destructive-foreground">
            {problem}
          </p>
        )}
      </div>
    </SettingsRow>
  );
}

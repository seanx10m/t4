import { RefreshIcon } from "~/components/ui/refresh-icon";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ExternalLink,
  History,
  MousePointerClick,
  PictureInPicture2,
  Pin,
  RadioTower,
} from "lucide-react";
import type { ScopedThreadRef } from "@t3tools/contracts";
import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useId,
  useState,
} from "react";
import { T, useGT } from "gt-react";

import { Button } from "~/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "~/components/ui/input-group";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { cn } from "~/lib/utils";

import { browserPageLabel } from "./browserPageSections";
import { type AddressSuggestion, useAddressSuggestions } from "./previewAddressSuggestions";

const SUGGESTION_ICONS = {
  pinned: Pin,
  recent: History,
  server: RadioTower,
} satisfies Record<AddressSuggestion["section"], unknown>;

interface Props {
  url: string;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  refreshDisabled: boolean;
  inputDisabled?: boolean | undefined;
  /** Owned by the caller so its shortcut handler can focus the address bar directly. */
  urlInputRef: RefObject<HTMLInputElement | null>;
  onBack: () => void;
  onForward: () => void;
  onRefresh: () => void;
  onStopLoading: () => void;
  onSubmit: (url: string) => void;
  /** Pinned, recent and local-server pages offered under the address field while typing. */
  suggestions: {
    readonly threadRef: ScopedThreadRef;
    readonly configuredUrls: ReadonlyArray<string> | undefined;
    readonly onOpen: (url: string) => void;
  };
  onOpenInBrowser?: (() => void) | undefined;
  /** Present while a page is loaded. */
  pin?:
    | {
        readonly pinned: boolean;
        readonly onToggle: () => void;
        readonly shortcutLabel: string | null;
      }
    | undefined;
  onCapture?: ((record: boolean) => void) | undefined;
  captureDisabled?: boolean | undefined;
  recording?: boolean | undefined;
  onPictureInPicture?: (() => void) | undefined;
  pictureInPicture?: boolean | undefined;
  pictureInPictureDisabled?: boolean | undefined;
  onPickElement?: (() => void) | undefined;
  pickActive?: boolean | undefined;
  pickDisabled?: boolean | undefined;
  pickDisabledReason?: string | undefined;
  trailingActions?: ReactNode;
  leadingActions?: ReactNode;
}

const NOOP = () => {};

export function PreviewChromeRow({
  url,
  loading,
  canGoBack,
  canGoForward,
  refreshDisabled,
  inputDisabled,
  urlInputRef: inputRef,
  onBack,
  onForward,
  onRefresh,
  onStopLoading,
  onSubmit,
  suggestions: suggestionSource,
  onOpenInBrowser,
  pin,
  onCapture,
  captureDisabled,
  recording,
  onPictureInPicture,
  pictureInPicture,
  pictureInPictureDisabled,
  onPickElement,
  pickActive,
  pickDisabled,
  pickDisabledReason,
  trailingActions,
  leadingActions,
}: Props) {
  const gt = useGT();
  const [draft, setDraft] = useState(url);
  const [inputFocused, setInputFocused] = useState(false);
  const [typing, setTyping] = useState(false);
  const [highlight, setHighlight] = useState<number | null>(null);
  const listId = useId();
  const suggestions = useAddressSuggestions({
    threadRef: suggestionSource.threadRef,
    configuredUrls: suggestionSource.configuredUrls,
    query: inputFocused && typing ? draft : "",
  });
  const highlighted = highlight === null ? undefined : suggestions[highlight];

  const submit = (event?: FormEvent | KeyboardEvent) => {
    event?.preventDefault();
    const next = draft.trim();
    if (next.length === 0) return;
    onSubmit(next);
    inputRef.current?.blur();
  };

  const openSuggestion = (url: string) => {
    suggestionSource.onOpen(url);
    inputRef.current?.blur();
  };

  const moveHighlight = (step: 1 | -1) => {
    const count = suggestions.length;
    setHighlight((current) =>
      current === null || current >= count
        ? step === 1
          ? 0
          : count - 1
        : (current + step + count) % count,
    );
  };

  return (
    <div className="relative">
      <form
        onSubmit={submit}
        className="flex h-10 min-h-10 shrink-0 items-center gap-1 border-b border-border/60 bg-background px-2 in-data-[preview-panel-mode=inline]:mb-3 in-data-[preview-panel-mode=inline]:h-7 in-data-[preview-panel-mode=inline]:min-h-7 in-data-[preview-panel-mode=inline]:border-b-transparent"
        data-surface-subheader
      >
        <div className="flex items-center gap-0.5" role="group" aria-label={gt("Navigation")}>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={canGoBack ? onBack : NOOP}
                  disabled={!canGoBack}
                  aria-label={gt("Back", { $context: "browser navigation" })}
                  type="button"
                />
              }
            >
              <ArrowLeft />
            </TooltipTrigger>
            <TooltipPopup>
              <T context="browser navigation">Back</T>
            </TooltipPopup>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={canGoForward ? onForward : NOOP}
                  disabled={!canGoForward}
                  aria-label={gt("Forward", { $context: "browser navigation" })}
                  type="button"
                />
              }
            >
              <ArrowRight />
            </TooltipTrigger>
            <TooltipPopup>
              <T context="browser navigation">Forward</T>
            </TooltipPopup>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={refreshDisabled ? NOOP : loading ? onStopLoading : onRefresh}
                  disabled={refreshDisabled}
                  aria-label={
                    loading ? gt("Stop", { $context: "stop loading the page" }) : gt("Refresh")
                  }
                  type="button"
                />
              }
            >
              <RefreshIcon refreshing={loading} />
            </TooltipTrigger>
            <TooltipPopup>
              {loading ? gt("Stop", { $context: "stop loading the page" }) : gt("Refresh")}
            </TooltipPopup>
          </Tooltip>
        </div>

        {leadingActions}

        <InputGroup variant="ghost" className="group/address h-7 flex-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <InputGroupInput
                  ref={inputRef}
                  value={inputFocused ? draft : url}
                  onChange={(event) => {
                    setDraft(event.target.value);
                    setTyping(true);
                    setHighlight(null);
                  }}
                  onFocus={() => {
                    setDraft(url);
                    setInputFocused(true);
                    setTyping(false);
                    setHighlight(null);
                    queueMicrotask(() => inputRef.current?.select());
                  }}
                  onBlur={() => {
                    setInputFocused(false);
                  }}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing || event.keyCode === 229) {
                      // A trusted Enter would still submit the form implicitly.
                      if (event.key === "Enter") event.preventDefault();
                      return;
                    }
                    if (
                      (event.key === "ArrowDown" || event.key === "ArrowUp") &&
                      suggestions.length > 0
                    ) {
                      event.preventDefault();
                      moveHighlight(event.key === "ArrowDown" ? 1 : -1);
                    }
                    if (event.key === "Enter") {
                      if (highlighted) {
                        event.preventDefault();
                        openSuggestion(highlighted.url);
                      } else submit(event);
                    }
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setDraft(url);
                      inputRef.current?.blur();
                    }
                  }}
                  placeholder={gt("Search or enter URL")}
                  aria-label={gt("Search or enter URL")}
                  aria-autocomplete="list"
                  aria-controls={suggestions.length > 0 ? listId : undefined}
                  aria-activedescendant={highlighted ? `${listId}-${highlight}` : undefined}
                  data-workspace-focus-default
                  spellCheck={false}
                  disabled={inputDisabled}
                  data-preview-url-input
                  size="sm"
                />
              }
            />
          </Tooltip>
          {(onOpenInBrowser && !inputFocused) || pin ? (
            <InputGroupAddon align="inline-end">
              {onOpenInBrowser && !inputFocused ? (
                <span className="pointer-events-none flex opacity-0 transition-opacity focus-within:pointer-events-auto focus-within:opacity-100 group-hover/address:pointer-events-auto group-hover/address:opacity-100">
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={onOpenInBrowser}
                          aria-label={gt("Open in system browser")}
                          type="button"
                        />
                      }
                    >
                      <ExternalLink />
                    </TooltipTrigger>
                    <TooltipPopup>
                      <T>Open in system browser</T>
                    </TooltipPopup>
                  </Tooltip>
                </span>
              ) : null}
              {pin ? (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={pin.onToggle}
                        aria-label={pin.pinned ? gt("Unpin page") : gt("Pin page")}
                        aria-pressed={pin.pinned}
                        type="button"
                      />
                    }
                  >
                    <Pin fill={pin.pinned ? "currentColor" : "none"} />
                  </TooltipTrigger>
                  <TooltipPopup>
                    {pin.pinned ? gt("Unpin page") : gt("Pin page")}
                    {pin.shortcutLabel ? ` (${pin.shortcutLabel})` : null}
                  </TooltipPopup>
                </Tooltip>
              ) : null}
            </InputGroupAddon>
          ) : null}
          {suggestions.length > 0 ? (
            <div
              id={listId}
              role="listbox"
              aria-label={gt("Suggestions")}
              // Keeps focus in the address field, so a click opens the row instead of closing the list.
              onMouseDown={(event) => event.preventDefault()}
              className="absolute inset-x-0 top-full z-40 mt-1 flex flex-col rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg/5"
            >
              {suggestions.map((suggestion, index) => {
                const Icon = SUGGESTION_ICONS[suggestion.section];
                return (
                  <div
                    key={`${suggestion.section}:${suggestion.url}`}
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === highlight}
                    onClick={() => openSuggestion(suggestion.url)}
                    className={cn(
                      "flex min-h-7 cursor-default items-center gap-2 rounded-sm px-2 py-1 text-sm hover:bg-accent hover:text-accent-foreground",
                      index === highlight && "bg-accent text-accent-foreground",
                    )}
                  >
                    <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 truncate">{suggestion.title}</span>
                    <span className="ms-auto min-w-0 shrink-[2] truncate text-xs text-muted-foreground">
                      {browserPageLabel(suggestion.url)}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}
        </InputGroup>

        {onPickElement ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant={pickActive ? "secondary" : "ghost"}
                  size="icon-xs"
                  onClick={onPickElement}
                  disabled={pickDisabled}
                  aria-label={pickActive ? gt("Cancel annotation") : gt("Annotate preview")}
                  aria-pressed={pickActive ? "true" : "false"}
                  type="button"
                />
              }
            >
              <MousePointerClick className={cn(pickActive && "text-primary")} />
            </TooltipTrigger>
            <TooltipPopup>
              {pickDisabled && pickDisabledReason
                ? pickDisabledReason
                : pickActive
                  ? gt("Cancel annotation (Esc)")
                  : gt("Annotate elements, regions, and drawings")}
            </TooltipPopup>
          </Tooltip>
        ) : null}
        {onCapture ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant={recording ? "secondary" : "ghost"}
                  size="icon-xs"
                  onClick={(event) => onCapture(event.shiftKey)}
                  aria-label={recording ? gt("Stop recording") : gt("Capture screenshot")}
                  type="button"
                  className="relative"
                  disabled={captureDisabled}
                />
              }
            >
              <Camera className={cn(recording && "text-destructive")} />
              {recording ? (
                <span className="absolute right-0.5 top-0.5 size-1.5 motion-safe:animate-status-pulse rounded-full bg-destructive" />
              ) : null}
            </TooltipTrigger>
            <TooltipPopup>
              {recording ? gt("Stop recording") : gt("Screenshot · Shift-click to record")}
            </TooltipPopup>
          </Tooltip>
        ) : null}
        {onPictureInPicture ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant={pictureInPicture ? "secondary" : "ghost"}
                  size="icon-xs"
                  onClick={onPictureInPicture}
                  aria-label={
                    pictureInPicture ? gt("Close floating preview") : gt("Float preview over chat")
                  }
                  aria-pressed={pictureInPicture ? "true" : "false"}
                  type="button"
                  disabled={pictureInPictureDisabled}
                />
              }
            >
              <PictureInPicture2 className={cn(pictureInPicture && "text-primary")} />
            </TooltipTrigger>
            <TooltipPopup>
              {pictureInPicture ? gt("Close floating preview") : gt("Float preview over chat")}
            </TooltipPopup>
          </Tooltip>
        ) : null}
        {trailingActions}
      </form>
      <div
        aria-hidden
        data-loading={loading}
        className="preview-loading-progress pointer-events-none absolute bottom-0 left-0 z-10 h-0.5 w-full origin-left rounded-r-full bg-primary"
        style={{ boxShadow: "0 0 6px 1px var(--color-ring)" }}
      />
    </div>
  );
}

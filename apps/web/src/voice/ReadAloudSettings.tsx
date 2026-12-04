import { defaultReadAloudVoiceId, type ReadAloudVoice } from "@t3tools/contracts";
import { useGT, useMessages } from "gt-react";
import { RefreshCwIcon, SquareIcon, Volume2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { SettingsRow, SettingsSection } from "../components/settings/settingsLayout";
import { Button } from "../components/ui/button";
import { DraftInput } from "../components/ui/draft-input";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Spinner } from "../components/ui/spinner";
import {
  usePrimarySettings,
  usePrimarySettingsAvailable,
  useUpdatePrimarySettings,
} from "../hooks/useSettings";
import { useFeature } from "../state/features";
import { T4Badge } from "../t4/T4Badge";
import { READ_ALOUD_ENGINES, type ReadAloudEngineId } from "./readAloud";
import {
  fetchReadAloudVoices,
  readAloud,
  useReadAloudEngine,
  useReadAloudSpeaking,
} from "./readAloudRuntime";

const TEST_ID = "read-aloud-settings-test";
const TEST_SENTENCE = "This is how read aloud will sound.";

type VoicesState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; voices: ReadonlyArray<ReadAloudVoice> }
  | { status: "error"; message: string };

/** Loads the endpoint's voices from the server whenever the saved address changes or `refresh` runs. */
function useEndpointVoices(active: boolean, url: string) {
  const [nonce, setNonce] = useState(0);
  const [done, setDone] = useState<{ key: string; state: VoicesState } | null>(null);
  const key = `${url}\n${nonce}`;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- fetches voices from the server, outside React
  useEffect(() => {
    if (!active || url === "") return;
    let cancelled = false;
    fetchReadAloudVoices().then(
      (voices) => {
        if (!cancelled) setDone({ key, state: { status: "ready", voices } });
      },
      (error: unknown) => {
        if (!cancelled)
          setDone({
            key,
            state: {
              status: "error",
              message: error instanceof Error ? error.message : String(error),
            },
          });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [active, url, key]);
  const state: VoicesState =
    !active || url === ""
      ? { status: "idle" }
      : done?.key === key
        ? done.state
        : { status: "loading" };
  return { state, refresh: () => setNonce((n) => n + 1) };
}

/** t4 fork: Settings -> Voice section that picks the read-aloud engine, saved on the environment. */
export function ReadAloudSettings() {
  const gt = useGT();
  const m = useMessages();
  const enabled = useFeature("voice.readAloud");
  const engine = useReadAloudEngine();
  const settings = usePrimarySettings();
  const updateSettings = useUpdatePrimarySettings();
  const available = usePrimarySettingsAvailable();
  const testing = useReadAloudSpeaking(TEST_ID);
  const custom = engine === "custom";
  const { state, refresh } = useEndpointVoices(enabled && custom, settings.readAloudEndpointUrl);
  if (!enabled) return null;
  const selected = READ_ALOUD_ENGINES.find((entry) => entry.id === engine);
  const voices = state.status === "ready" ? state.voices : [];
  const voice =
    voices.find((entry) => entry.id === settings.readAloudVoice)?.id ??
    (settings.readAloudVoice === "" ? defaultReadAloudVoiceId(voices) : undefined);

  return (
    <SettingsSection id="voice-read-aloud" title={gt("Read aloud")} titleAction={<T4Badge />}>
      <SettingsRow
        title={gt("Voice engine")}
        description={
          selected
            ? gt("Saved on your environment, so every device you connect uses it. {engine}", {
                engine: m(selected.description),
              })
            : undefined
        }
        control={
          <Select
            value={engine}
            disabled={!available}
            onValueChange={(value) => {
              if (!value) return;
              readAloud.stop();
              void updateSettings({
                readAloudEngine: value as Exclude<ReadAloudEngineId, "local">,
              });
            }}
          >
            <SelectTrigger size="sm" aria-label={gt("Read aloud engine")} className="max-w-72">
              <SelectValue>{selected ? m(selected.label) : undefined}</SelectValue>
            </SelectTrigger>
            <SelectPopup align="end" alignItemWithTrigger={false}>
              {READ_ALOUD_ENGINES.map((entry) => (
                <SelectItem key={entry.id} value={entry.id} disabled={entry.planned === true}>
                  {m(entry.label)}
                  {entry.planned ? ` ${gt("(coming soon)")}` : ""}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        }
      />
      {custom ? (
        <>
          <SettingsRow
            title={gt("Endpoint address")}
            description={gt(
              "Base address of an OpenAI-compatible speech server. Your environment calls it, not this browser.",
            )}
            control={
              <DraftInput
                size="sm"
                className="w-72"
                aria-label={gt("Custom endpoint address")}
                placeholder="http://host:8765"
                spellCheck={false}
                disabled={!available}
                value={settings.readAloudEndpointUrl}
                onCommit={(next) => {
                  const url = next.trim();
                  if (url === settings.readAloudEndpointUrl) return;
                  readAloud.stop();
                  void updateSettings({ readAloudEndpointUrl: url, readAloudVoice: "" });
                }}
              />
            }
          />
          <SettingsRow
            title={gt("Speaking voice")}
            description={
              state.status === "error"
                ? state.message
                : settings.readAloudEndpointUrl === ""
                  ? gt("Set the endpoint address to list its voices.")
                  : gt("Voices offered by the endpoint.")
            }
            control={
              <div className="flex items-center gap-2">
                {state.status === "loading" ? <Spinner className="size-4" /> : null}
                <Select
                  value={voice ?? null}
                  disabled={!available || voices.length === 0}
                  onValueChange={(value) => {
                    if (!value) return;
                    readAloud.stop();
                    void updateSettings({ readAloudVoice: value });
                  }}
                >
                  <SelectTrigger size="sm" aria-label={gt("Read aloud voice")} className="w-44">
                    <SelectValue>{voice}</SelectValue>
                  </SelectTrigger>
                  <SelectPopup align="end" alignItemWithTrigger={false}>
                    {voices.map((entry) => (
                      <SelectItem key={entry.id} value={entry.id} disabled={!entry.ready}>
                        {entry.id}
                      </SelectItem>
                    ))}
                  </SelectPopup>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label={gt("Refresh voices")}
                  disabled={settings.readAloudEndpointUrl === "" || state.status === "loading"}
                  onClick={refresh}
                >
                  <RefreshCwIcon />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={settings.readAloudEndpointUrl === ""}
                  onClick={() => readAloud.toggle(TEST_ID, TEST_SENTENCE)}
                >
                  {testing ? <SquareIcon /> : <Volume2Icon />}
                  {testing ? gt("Stop") : gt("Test")}
                </Button>
              </div>
            }
          />
        </>
      ) : null}
    </SettingsSection>
  );
}

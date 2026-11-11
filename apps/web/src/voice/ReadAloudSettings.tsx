import { useGT, useMessages } from "gt-react";
import { SettingsRow, SettingsSection } from "../components/settings/settingsLayout";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { useFeature } from "../state/features";
import { READ_ALOUD_ENGINES, useReadAloudEngine, type ReadAloudEngineId } from "./readAloud";
import { chooseReadAloudEngine } from "./readAloudRuntime";

/** t4 fork: Settings -> Voice section that picks the read-aloud engine. */
export function ReadAloudSettings() {
  const gt = useGT();
  const m = useMessages();
  const enabled = useFeature("voice.readAloud");
  const engine = useReadAloudEngine();
  if (!enabled) return null;
  const selected = READ_ALOUD_ENGINES.find((entry) => entry.id === engine);

  return (
    <SettingsSection id="voice-read-aloud" title={gt("Read aloud")}>
      <SettingsRow
        title={gt("Voice engine (this browser)")}
        description={
          selected
            ? gt("Applies only to this browser, not to your projects or environments. {engine}", {
                engine: m(selected.description),
              })
            : undefined
        }
        control={
          <Select
            value={engine}
            onValueChange={(value) => {
              if (value) chooseReadAloudEngine(value as ReadAloudEngineId);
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
    </SettingsSection>
  );
}

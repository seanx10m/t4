import { getCloudSpeechKeys, synthesizeCloudSpeech } from "@t3tools/client-runtime/voice-input";
import { msg } from "gt-react";
import { useSyncExternalStore } from "react";

import { m } from "../i18n/messages";
import { runEnvironmentSpeech } from "../speech/runEnvironmentSpeech";
import { readPrimaryEnvironmentId } from "../state/environments";
import { readPreparedConnection } from "../state/session";
import { toastManager } from "../components/ui/toast";
import {
  createCloudBackend,
  createReadAloud,
  createSystemBackend,
  getReadAloudEngine,
  resolveBackend,
  setReadAloudEngine,
  type ReadAloudEngineId,
  type SpeechBackend,
} from "./readAloud";

function playAudio(audio: { audioBase64: string; mimeType: string }) {
  const bytes = Uint8Array.from(atob(audio.audioBase64), (char) => char.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: audio.mimeType }));
  const element = new Audio(url);
  const release = () => URL.revokeObjectURL(url);
  const done = new Promise<void>((resolve, reject) => {
    element.onended = () => resolve();
    element.onerror = () => reject(new Error("Audio playback failed."));
  }).finally(release);
  void element.play().catch(() => element.onerror?.(new Event("error")));
  return {
    done,
    stop() {
      element.onended = null;
      element.onerror = null;
      element.pause();
      release();
    },
  };
}

// Backends are cached so cancel() reaches the same speechSynthesis or player that speak() used.
let systemBackend: SpeechBackend | null | undefined;
let openAiBackend: SpeechBackend | undefined;
const backends: Partial<Record<ReadAloudEngineId, () => SpeechBackend | null>> = {
  system: () =>
    systemBackend === undefined ? (systemBackend = createSystemBackend()) : systemBackend,
  openai: () => {
    const environmentId = readPrimaryEnvironmentId();
    if (environmentId === null) return null;
    openAiBackend ??= createCloudBackend({
      synthesize: async (text) => {
        const prepared = readPreparedConnection(environmentId);
        if (prepared === null) throw new Error("The environment is not connected.");
        const keys = await runEnvironmentSpeech(getCloudSpeechKeys(prepared));
        if (!keys.openai) throw new Error("Add your OpenAI API key in Settings → Voice.");
        return runEnvironmentSpeech(synthesizeCloudSpeech(prepared, text));
      },
      play: playAudio,
      onFailure: (error) =>
        toastManager.add({
          type: "error",
          title: m(msg("Could not read aloud")),
          description: error instanceof Error ? error.message : String(error),
        }),
    });
    return openAiBackend;
  },
};

export const readAloud = createReadAloud(() => resolveBackend(getReadAloudEngine(), backends));

export function chooseReadAloudEngine(engine: ReadAloudEngineId) {
  readAloud.stop();
  setReadAloudEngine(engine);
}

export function useReadAloudSpeaking(id: string): boolean {
  return useSyncExternalStore(
    readAloud.subscribe,
    () => readAloud.getSpeakingId() === id,
    () => false,
  );
}

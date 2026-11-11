import { msg } from "gt-react";
import { useSyncExternalStore } from "react";

/** t4 fork: read assistant messages aloud through one of a few swappable speech engines. */

const MAX_CHUNK_CHARS = 220;

const tableCells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());
const isTableRow = (line: string) => /^\s*\|.*\|\s*$/.test(line);
const isTableDivider = (line: string) => isTableRow(line) && /^[\s|:-]+$/.test(line);

function stripInlineMarkdown(text: string) {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/, "")
    .replace(/(\*\*|__|\*|_|~~)/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Markdown to what a person would say: tables by row, no code blocks, link targets, or markup. */
export function plainTextForSpeech(markdown: string): string {
  const lines = markdown.replace(/```[\s\S]*?(```|$)/g, "\n").split("\n");
  const spoken: string[] = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    if (isTableRow(line) && isTableDivider(lines[index + 1] ?? "")) {
      const header = tableCells(line).map(stripInlineMarkdown);
      index += 2;
      for (; index < lines.length && isTableRow(lines[index]!); index++) {
        spoken.push(
          tableCells(lines[index]!)
            .map((cell, column) => `${header[column] ?? ""}: ${stripInlineMarkdown(cell)}`)
            .join(", "),
        );
      }
      index -= 1;
      continue;
    }
    spoken.push(stripInlineMarkdown(line));
  }
  // A period ends every block so headings, list items, and rows are spoken with a pause.
  return spoken
    .filter((block) => block !== "")
    .map((block) => (/[.!?:;]$/.test(block) ? block : `${block}.`))
    .join(" ");
}

/** Splits at sentence boundaries into pieces of about `maxChars`. */
export function chunkForSpeech(text: string, maxChars = MAX_CHUNK_CHARS): string[] {
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [];
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (current !== "" && current.length + sentence.length > maxChars) {
      chunks.push(current.trim());
      current = "";
    }
    current += sentence;
  }
  if (current.trim() !== "") chunks.push(current.trim());
  return chunks;
}

export interface SpeechBackend {
  speak(text: string, handlers: { onEnd(): void; onError(): void }): void;
  cancel(): void;
}

export type ReadAloudEngineId = "system" | "openai" | "local";

export const READ_ALOUD_ENGINES: ReadonlyArray<{
  id: ReadAloudEngineId;
  label: ReturnType<typeof msg>;
  description: ReturnType<typeof msg>;
  /** A planned engine is listed but cannot be picked yet. */
  planned?: true;
}> = [
  {
    id: "system",
    label: msg("System voice"),
    description: msg("Built in. Uses your system's voices, which is Apple speech on macOS."),
  },
  {
    id: "openai",
    label: "OpenAI",
    description: msg(
      "Uses the OpenAI key saved under Voice transcription. Message text is sent to OpenAI.",
    ),
  },
  {
    id: "local",
    label: msg("Local model"),
    description: msg("A downloadable on-device voice. Coming soon."),
    planned: true,
  },
];

/** Chromium drops a long utterance after about fifteen seconds, so speak sentence-sized chunks. */
export function createSystemBackend(
  scope: {
    speechSynthesis?: SpeechSynthesis;
    SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance;
  } = globalThis,
): SpeechBackend | null {
  const synth = scope.speechSynthesis;
  const Utterance = scope.SpeechSynthesisUtterance;
  if (!synth || !Utterance) return null;
  return {
    speak(text, handlers) {
      const chunks = chunkForSpeech(text);
      chunks.forEach((chunk, index) => {
        const utterance = new Utterance(chunk);
        if (index === chunks.length - 1) utterance.onend = handlers.onEnd;
        utterance.onerror = handlers.onError;
        synth.speak(utterance);
      });
    },
    cancel: () => synth.cancel(),
  };
}

export interface SynthesizedAudio {
  readonly audioBase64: string;
  readonly mimeType: string;
}

/** Fetches audio for each chunk (the next one while the current plays) and plays them in order. */
export function createCloudBackend(deps: {
  synthesize(text: string): Promise<SynthesizedAudio>;
  /** Resolves when playback ends; `stop` is called by cancel. */
  play(audio: SynthesizedAudio): { done: Promise<void>; stop(): void };
  onFailure(error: unknown): void;
  maxChars?: number;
}): SpeechBackend {
  let run = 0;
  let stopCurrent: (() => void) | undefined;
  return {
    speak(text, handlers) {
      const mine = ++run;
      const chunks = chunkForSpeech(text, deps.maxChars ?? 3500);
      void (async () => {
        try {
          let next = deps.synthesize(chunks[0]!);
          for (let index = 0; index < chunks.length; index++) {
            const audio = await next;
            if (mine !== run) return;
            if (index + 1 < chunks.length) next = deps.synthesize(chunks[index + 1]!);
            const playback = deps.play(audio);
            stopCurrent = playback.stop;
            await playback.done;
            if (mine !== run) return;
          }
          handlers.onEnd();
        } catch (error) {
          if (mine !== run) return;
          deps.onFailure(error);
          handlers.onError();
        }
      })();
    },
    cancel() {
      run += 1;
      stopCurrent?.();
      stopCurrent = undefined;
    },
  };
}

export function resolveBackend(
  engine: ReadAloudEngineId,
  backends: Partial<Record<ReadAloudEngineId, () => SpeechBackend | null>>,
): SpeechBackend | null {
  const entry = READ_ALOUD_ENGINES.find((candidate) => candidate.id === engine);
  if (!entry || entry.planned) return null;
  return backends[engine]?.() ?? null;
}

export function createReadAloud(resolve: () => SpeechBackend | null) {
  let speakingId: string | null = null;
  let activeBackend: SpeechBackend | null = null;
  let generation = 0;
  const listeners = new Set<() => void>();
  const set = (next: string | null) => {
    if (speakingId === next) return;
    speakingId = next;
    for (const listener of listeners) listener();
  };
  const cancelActive = () => {
    generation += 1;
    activeBackend?.cancel();
    activeBackend = null;
  };

  return {
    isAvailable: () => resolve() !== null,
    getSpeakingId: () => speakingId,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    stop() {
      cancelActive();
      set(null);
    },
    /** Speaks `markdown` as `id`; calling again for the id that is speaking stops it. */
    toggle(id: string, markdown: string) {
      const wasSpeaking = speakingId === id;
      cancelActive();
      const text = plainTextForSpeech(markdown);
      const backend = wasSpeaking || text === "" ? null : resolve();
      if (!backend) return set(null);
      const mine = generation;
      const finish = () => {
        if (mine === generation) set(null);
      };
      activeBackend = backend;
      set(id);
      backend.speak(text, { onEnd: finish, onError: finish });
    },
  };
}

export type ReadAloud = ReturnType<typeof createReadAloud>;

const ENGINE_STORAGE_KEY = "t4.readAloud.engine";
const engineListeners = new Set<() => void>();

export function getReadAloudEngine(): ReadAloudEngineId {
  try {
    const stored = localStorage.getItem(ENGINE_STORAGE_KEY);
    const entry = READ_ALOUD_ENGINES.find((engine) => engine.id === stored);
    if (entry && !entry.planned) return entry.id;
  } catch {
    // Storage can be blocked; the default engine still works.
  }
  return "system";
}

export function setReadAloudEngine(engine: ReadAloudEngineId): void {
  try {
    localStorage.setItem(ENGINE_STORAGE_KEY, engine);
  } catch {
    // Without storage the choice lasts until reload at most.
  }
  for (const listener of engineListeners) listener();
}

export function useReadAloudEngine(): ReadAloudEngineId {
  return useSyncExternalStore(
    (listener) => {
      engineListeners.add(listener);
      return () => {
        engineListeners.delete(listener);
      };
    },
    getReadAloudEngine,
    () => "system" as const,
  );
}

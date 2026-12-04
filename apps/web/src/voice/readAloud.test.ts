import { describe, expect, it } from "vite-plus/test";

import {
  chunkForSpeech,
  createCloudBackend,
  createReadAloud,
  createSystemBackend,
  plainTextForSpeech,
  resolveBackend,
  resolveReadAloudEngine,
  type SpeechBackend,
} from "./readAloud";

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((next) => {
    resolve = next;
  });
  return { promise, resolve };
}

function fakeBackend() {
  const calls: string[] = [];
  const finishers: Array<() => void> = [];
  const backend: SpeechBackend = {
    speak(text, handlers) {
      calls.push(`speak:${text}`);
      finishers.push(handlers.onEnd);
    },
    cancel() {
      calls.push("cancel");
    },
  };
  return { backend, calls, finishers };
}

describe("createReadAloud", () => {
  it("toggles one message on and off", () => {
    const { backend, calls } = fakeBackend();
    const readAloud = createReadAloud(() => backend);
    readAloud.toggle("a", "Hello **there**");
    expect(readAloud.getSpeakingId()).toBe("a");
    expect(calls).toEqual(["speak:Hello there."]);
    readAloud.toggle("a", "Hello **there**");
    expect(readAloud.getSpeakingId()).toBeNull();
    expect(calls.at(-1)).toBe("cancel");
  });

  it("plays one message at a time and ignores the old one finishing late", () => {
    const { backend, finishers } = fakeBackend();
    const readAloud = createReadAloud(() => backend);
    readAloud.toggle("a", "One.");
    readAloud.toggle("b", "Two.");
    finishers[0]?.();
    expect(readAloud.getSpeakingId()).toBe("b");
    finishers[1]?.();
    expect(readAloud.getSpeakingId()).toBeNull();
  });

  it("does not start for text with nothing to say or without an engine", () => {
    const { backend } = fakeBackend();
    const readAloud = createReadAloud(() => backend);
    readAloud.toggle("a", "```ts\ncode\n```");
    expect(readAloud.getSpeakingId()).toBeNull();
    const none = createReadAloud(() => null);
    none.toggle("a", "Hi.");
    expect(none.getSpeakingId()).toBeNull();
    expect(none.isAvailable()).toBe(false);
  });
});

describe("engine selection", () => {
  it("is unavailable without speech synthesis", () => {
    expect(createSystemBackend({})).toBeNull();
  });

  it("never resolves a planned engine, even when a backend is registered", () => {
    const { backend } = fakeBackend();
    expect(resolveBackend("local", { local: () => backend })).toBeNull();
    expect(resolveBackend("system", { system: () => backend })).toBe(backend);
    expect(resolveBackend("openai", {})).toBeNull();
    expect(resolveBackend("custom", { custom: () => backend })).toBe(backend);
  });

  it("follows the environment's saved engine, else the system voice", () => {
    expect(resolveReadAloudEngine("custom")).toBe("custom");
    expect(resolveReadAloudEngine(null)).toBe("system");
  });
});

describe("createCloudBackend", () => {
  const audio = { audioBase64: "", mimeType: "audio/mpeg" };

  it("plays chunks in order, then reports the end", async () => {
    const played: string[] = [];
    const requested: string[] = [];
    const ended = deferred<void>();
    const backend = createCloudBackend({
      maxChars: 12,
      synthesize: async (text) => {
        requested.push(text);
        return { ...audio, audioBase64: text };
      },
      play: (next) => {
        played.push(next.audioBase64);
        return { done: Promise.resolve(), stop() {} };
      },
      onFailure() {},
    });
    backend.speak("First one. Second one.", { onEnd: ended.resolve, onError() {} });
    await ended.promise;
    expect(played).toEqual(["First one.", "Second one."]);
    expect(requested).toEqual(played);
  });

  it("stops playing and stays quiet after cancel", async () => {
    const stops: string[] = [];
    const playing = deferred<void>();
    let ended = false;
    const backend = createCloudBackend({
      synthesize: async () => audio,
      play: () => {
        playing.resolve();
        return { done: new Promise<void>(() => {}), stop: () => stops.push("stop") };
      },
      onFailure() {},
    });
    backend.speak("Hello.", { onEnd: () => (ended = true), onError() {} });
    await playing.promise;
    backend.cancel();
    expect(stops).toEqual(["stop"]);
    expect(ended).toBe(false);
  });

  it("renders one chunk at a time and never starts the next after cancel", async () => {
    const requested: string[] = [];
    const first = deferred<typeof audio>();
    const playing = deferred<void>();
    const backend = createCloudBackend({
      maxChars: 12,
      synthesize: (text) => {
        requested.push(text);
        return requested.length === 1 ? first.promise : Promise.resolve(audio);
      },
      play: () => {
        playing.resolve();
        return { done: new Promise<void>(() => {}), stop() {} };
      },
      onFailure() {},
    });
    backend.speak("First one. Second one. Third one.", { onEnd() {}, onError() {} });
    first.resolve(audio);
    await playing.promise;
    // The next chunk renders while the first plays, but no further.
    expect(requested).toEqual(["First one.", "Second one."]);
    backend.cancel();
    expect(requested).toHaveLength(2);
  });

  it("reports a failed request once", async () => {
    const failed = deferred<unknown>();
    const backend = createCloudBackend({
      synthesize: () => Promise.reject(new Error("no key")),
      play: () => ({ done: Promise.resolve(), stop() {} }),
      onFailure: failed.resolve,
    });
    backend.speak("Hello.", { onEnd() {}, onError() {} });
    expect(await failed.promise).toEqual(new Error("no key"));
  });
});

describe("speech text", () => {
  it("drops code and markup", () => {
    expect(
      plainTextForSpeech("# Title\n\nSee [docs](http://x.y) and `foo`.\n\n```\nrm -rf\n```"),
    ).toBe("Title. See docs and foo.");
  });

  it("reads tables row by row", () => {
    const table =
      "| Step | Tool | Result |\n| --- | --- | --- |\n| Read | read | 1 file |\n| Write | edit | **done** |";
    expect(plainTextForSpeech(table)).toBe(
      "Step: Read, Tool: read, Result: 1 file. Step: Write, Tool: edit, Result: done.",
    );
  });

  it("pauses between a heading and a list", () => {
    expect(plainTextForSpeech("## Done\n- Reads the manifest\n- Asks first")).toBe(
      "Done. Reads the manifest. Asks first.",
    );
  });

  it("chunks long text at sentence boundaries", () => {
    const sentence = "This is a sentence of moderate length that fills space nicely. ";
    const chunks = chunkForSpeech(sentence.repeat(10));
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 260)).toBe(true);
  });
});

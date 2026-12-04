import * as NodeServices from "@effect/platform-node/NodeServices";
import { describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import * as DesktopConfig from "./DesktopConfig.ts";
import * as DesktopEnvironment from "./DesktopEnvironment.ts";
import { install, MARKER, renderCliShim } from "./DesktopCliShim.ts";

const INSTALLED = "/Applications/T4 Code.app/Contents/MacOS/T4 Code";

const installFrom = (home: string, executable: string) =>
  install(executable).pipe(
    Effect.provide(
      DesktopEnvironment.layer({
        dirname: "/repo/apps/desktop/src",
        homeDirectory: home,
        platform: "darwin",
        processArch: "arm64",
        appVersion: "0.1.13",
        appPath: "/repo",
        isPackaged: true,
        resourcesPath: "/Applications/T4 Code.app/Contents/Resources",
        runningUnderArm64Translation: false,
      }).pipe(
        Layer.provideMerge(
          Layer.mergeAll(NodeServices.layer, DesktopConfig.layerTest({ T3CODE_HOME: home })),
        ),
      ),
    ),
  );

const withHome = <A, E>(
  body: (input: {
    readonly home: string;
    readonly shim: string;
    readonly fs: FileSystem.FileSystem;
  }) => Effect.Effect<A, E, never>,
) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const home = yield* fs.makeTempDirectoryScoped({ prefix: "t4-cli-shim-install-" });
    const shim = path.join(home, "bin", "t3");
    yield* fs.makeDirectory(path.dirname(shim), { recursive: true });
    return yield* body({ home, shim, fs });
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer));

describe("install", () => {
  it.effect("rewrites a launcher it wrote before the T4 rename", () =>
    withHome(({ home, shim, fs }) =>
      Effect.gen(function* () {
        const stale = "/private/tmp/scratchpad/T4 Code.app/Contents/MacOS/T4 Code";
        const before = renderCliShim({
          target: { kind: "direct", executable: stale, entry: "/x/bin.mjs" },
          shimPath: shim,
          t3Home: home,
        }).replace(MARKER, "Written by T3 Code: runs the desktop app's bundled t3 CLI.");
        yield* fs.writeFileString(shim, before);

        expect(Option.getOrNull(yield* installFrom(home, INSTALLED))).toBe(shim);
        const after = yield* fs.readFileString(shim);
        expect(after).toContain(`app='${INSTALLED}'`);
        expect(after).not.toContain(stale);
      }),
    ),
  );

  it.effect("leaves a t3 it did not write", () =>
    withHome(({ home, shim, fs }) =>
      Effect.gen(function* () {
        yield* fs.writeFileString(shim, "#!/bin/sh\necho mine\n");

        expect(Option.isNone(yield* installFrom(home, INSTALLED))).toBe(true);
        expect(yield* fs.readFileString(shim)).toBe("#!/bin/sh\necho mine\n");
      }),
    ),
  );

  it.effect.each([
    "/private/tmp/claude-502/scratchpad/t4app/T4 Code.app/Contents/MacOS/T4 Code",
    "/private/var/folders/xy/T/AppTranslocation/ABC/d/T4 Code.app/Contents/MacOS/T4 Code",
  ])("never points the launcher at a temporary copy: %s", (executable) =>
    withHome(({ home, shim, fs }) =>
      Effect.gen(function* () {
        yield* installFrom(home, INSTALLED);
        const good = yield* fs.readFileString(shim);

        expect(Option.isNone(yield* installFrom(home, executable))).toBe(true);
        expect(yield* fs.readFileString(shim)).toBe(good);
      }),
    ),
  );
});

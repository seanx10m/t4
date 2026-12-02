import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";

import * as ElectronWindow from "../electron/ElectronWindow.ts";
import * as DesktopThreadClaims from "./DesktopThreadClaims.ts";

const makeWindow = (id: number) => ({ webContents: { id } }) as unknown as Electron.BrowserWindow;

const makeLayer = (windows: Ref.Ref<ReadonlyArray<Electron.BrowserWindow>>) =>
  DesktopThreadClaims.layer.pipe(
    Layer.provide(
      Layer.mock(ElectronWindow.ElectronWindow)({
        appWindows: Ref.get(windows),
      }),
    ),
  );

describe("DesktopThreadClaims", () => {
  it.effect("keeps a thread in one window, moves a window's claim, and frees it on close", () =>
    Effect.gen(function* () {
      const first = makeWindow(1);
      const second = makeWindow(2);
      const windows = yield* Ref.make<ReadonlyArray<Electron.BrowserWindow>>([first, second]);
      const claims = yield* Effect.provide(
        DesktopThreadClaims.DesktopThreadClaims,
        makeLayer(windows),
      );

      assert.deepStrictEqual(yield* claims.claim(1, "env:thread-a"), { claimed: true });
      // Claiming again from the same window is not a conflict.
      assert.deepStrictEqual(yield* claims.claim(1, "env:thread-a"), { claimed: true });

      const conflict = yield* claims.claim(2, "env:thread-a");
      assert.deepStrictEqual(conflict, { claimed: false, owner: first });

      // A refused claim leaves the second window's other claim alone.
      assert.deepStrictEqual(yield* claims.claim(2, "env:thread-b"), { claimed: true });
      assert.deepStrictEqual(yield* claims.claim(2, "env:thread-a"), {
        claimed: false,
        owner: first,
      });
      assert.deepStrictEqual(yield* claims.claim(1, "env:thread-b"), {
        claimed: false,
        owner: second,
      });

      // Leaving a thread releases it.
      yield* claims.claim(1, null);
      assert.deepStrictEqual(yield* claims.claim(2, "env:thread-a"), { claimed: true });

      // Turning the setting off forgets every claim.
      yield* claims.clear;
      assert.deepStrictEqual(yield* claims.claim(1, "env:thread-a"), { claimed: true });
      yield* claims.claim(1, null);

      // A window that closed owns nothing.
      yield* Ref.set(windows, [first]);
      assert.deepStrictEqual(yield* claims.claim(1, "env:thread-a"), { claimed: true });
    }),
  );

  it.effect("reads the multi-window setting as off until settings say otherwise", () =>
    Effect.gen(function* () {
      const read = (settings: Option.Option<{ multiWindowEnabled: boolean }>) =>
        DesktopThreadClaims.readMultiWindowEnabled({
          get: Effect.succeed(settings),
        } as never);
      assert.isFalse(yield* read(Option.none()));
      assert.isFalse(yield* read(Option.some({ multiWindowEnabled: false })));
      assert.isTrue(yield* read(Option.some({ multiWindowEnabled: true })));
    }),
  );
});

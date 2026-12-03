import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";

import * as ElectronWindow from "../electron/ElectronWindow.ts";
import * as DesktopClientSettings from "../settings/DesktopClientSettings.ts";

export type ThreadClaimResult =
  | { readonly claimed: true }
  | { readonly claimed: false; readonly owner: Electron.BrowserWindow };

/** Labs switch. Reads settings each time so toggling takes effect without a restart. */
export const readMultiWindowEnabled = (
  clientSettings: DesktopClientSettings.DesktopClientSettings["Service"],
) =>
  clientSettings.get.pipe(
    Effect.map(Option.match({ onNone: () => false, onSome: (s) => s.multiWindowEnabled })),
    Effect.orElseSucceed(() => false),
  );

/**
 * One thread is open in at most one window. Each window holds at most one claim. A closed window
 * never owns anything: claims whose window is gone are dropped on the next call.
 */
export class DesktopThreadClaims extends Context.Service<
  DesktopThreadClaims,
  {
    /** `null` releases the sender's claim. A conflict leaves the sender's earlier claim as it was. */
    readonly claim: (
      senderWebContentsId: number,
      threadKey: string | null,
    ) => Effect.Effect<ThreadClaimResult>;
    /** Forgets every claim. Used when the multi-window setting goes off. */
    readonly clear: Effect.Effect<void>;
  }
>()("@t3tools/desktop/window/DesktopThreadClaims") {}

const make = Effect.gen(function* () {
  const electronWindow = yield* ElectronWindow.ElectronWindow;
  const claimsRef = yield* Ref.make<ReadonlyMap<number, string>>(new Map());

  return DesktopThreadClaims.of({
    clear: Ref.set(claimsRef, new Map()),
    claim: Effect.fn("DesktopThreadClaims.claim")(function* (senderWebContentsId, threadKey) {
      const windows = yield* electronWindow.appWindows;
      const live = new Map(windows.map((window) => [window.webContents.id, window] as const));
      const claims = new Map(
        [...(yield* Ref.get(claimsRef))].filter(([webContentsId]) => live.has(webContentsId)),
      );
      if (threadKey === null) {
        claims.delete(senderWebContentsId);
        yield* Ref.set(claimsRef, claims);
        return { claimed: true } as const;
      }
      for (const [webContentsId, key] of claims) {
        const owner = live.get(webContentsId);
        if (key === threadKey && webContentsId !== senderWebContentsId && owner !== undefined) {
          yield* Ref.set(claimsRef, claims);
          return { claimed: false, owner } as const;
        }
      }
      claims.set(senderWebContentsId, threadKey);
      yield* Ref.set(claimsRef, claims);
      return { claimed: true } as const;
    }),
  });
});

export const layer = Layer.effect(DesktopThreadClaims, make);

import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import * as ElectronWindow from "../../electron/ElectronWindow.ts";
import * as DesktopClientSettings from "../../settings/DesktopClientSettings.ts";
import * as DesktopThreadClaims from "../../window/DesktopThreadClaims.ts";
import * as DesktopWindow from "../../window/DesktopWindow.ts";
import * as IpcChannels from "../channels.ts";
import * as DesktopIpc from "../DesktopIpc.ts";

/** Claims `threadKey` for the sending window. A conflict focuses the owner and answers false. */
export const claimThread = DesktopIpc.makeIpcMethod({
  channel: IpcChannels.CLAIM_THREAD_CHANNEL,
  payload: Schema.NullOr(Schema.String),
  result: Schema.Boolean,
  handler: Effect.fn("desktop.ipc.multiWindow.claimThread")(function* (threadKey, event) {
    const clientSettings = yield* DesktopClientSettings.DesktopClientSettings;
    if (
      event === undefined ||
      !(yield* DesktopThreadClaims.readMultiWindowEnabled(clientSettings))
    ) {
      return true;
    }
    const claims = yield* DesktopThreadClaims.DesktopThreadClaims;
    const result = yield* claims.claim(event.sender.id, threadKey);
    if (result.claimed) return true;
    yield* (yield* ElectronWindow.ElectronWindow).reveal(result.owner);
    return false;
  }),
});

export const openNewWindow = DesktopIpc.makeIpcMethod({
  channel: IpcChannels.OPEN_NEW_WINDOW_CHANNEL,
  payload: Schema.Void,
  result: Schema.Void,
  handler: Effect.fn("desktop.ipc.multiWindow.openNewWindow")(function* () {
    yield* (yield* DesktopWindow.DesktopWindow).openNewWindow;
  }),
});

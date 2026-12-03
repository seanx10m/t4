import { ClientSettingsSchema } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { applyLanguage } from "../../i18n/messages.ts";
import * as DesktopClientSettings from "../../settings/DesktopClientSettings.ts";
import * as DesktopSnapShot from "../../snapShot/DesktopSnapShot.ts";
import * as DesktopApplicationMenu from "../../window/DesktopApplicationMenu.ts";
import * as DesktopThreadClaims from "../../window/DesktopThreadClaims.ts";
import { readMultiWindowEnabled } from "../../window/DesktopThreadClaims.ts";
import * as IpcChannels from "../channels.ts";
import * as DesktopIpc from "../DesktopIpc.ts";

export const getClientSettings = DesktopIpc.makeIpcMethod({
  channel: IpcChannels.GET_CLIENT_SETTINGS_CHANNEL,
  payload: Schema.Void,
  result: Schema.NullOr(ClientSettingsSchema),
  handler: Effect.fn("desktop.ipc.clientSettings.get")(function* () {
    const clientSettings = yield* DesktopClientSettings.DesktopClientSettings;
    return Option.getOrNull(yield* clientSettings.get);
  }),
});

export const setClientSettings = DesktopIpc.makeIpcMethod({
  channel: IpcChannels.SET_CLIENT_SETTINGS_CHANNEL,
  payload: ClientSettingsSchema,
  result: Schema.Void,
  handler: Effect.fn("desktop.ipc.clientSettings.set")(function* (settings) {
    const clientSettings = yield* DesktopClientSettings.DesktopClientSettings;
    const snapShot = yield* DesktopSnapShot.DesktopSnapShot;
    const multiWindowWasEnabled = yield* readMultiWindowEnabled(clientSettings);
    yield* clientSettings.set(settings);
    if (multiWindowWasEnabled !== settings.multiWindowEnabled) {
      if (!settings.multiWindowEnabled) {
        // Stale claims would wrongly refuse threads once the setting comes back on.
        const claims = yield* Effect.serviceOption(DesktopThreadClaims.DesktopThreadClaims);
        if (Option.isSome(claims)) yield* claims.value.clear;
      }
      // The File and Dock menus list New Window only while the setting is on.
      const menu = yield* Effect.serviceOption(DesktopApplicationMenu.DesktopApplicationMenu);
      if (Option.isSome(menu)) yield* menu.value.configure;
    }
    yield* snapShot.configure(settings);
    yield* applyLanguage(settings.language);
  }),
});

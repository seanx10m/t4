import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import {
  configuredHostedAppUrl,
  hasHostedPairingRequest,
  isHostedStaticApp,
  readHostedPairingRequest,
} from "./hostedPairing";

describe("hostedPairing", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reads hosted pairing host and query token parameters", () => {
    const url = new URL("https://hosted-app.t4.invalid/pair?host=100.64.1.2:3773&token=ABCD1234");

    expect(readHostedPairingRequest(url)).toEqual({
      host: "100.64.1.2:3773",
      token: "ABCD1234",
      label: "",
    });
    expect(hasHostedPairingRequest(url)).toBe(true);
  });

  it("never reports a hosted static app and links to its own origin", () => {
    vi.stubGlobal("window", { location: new URL("https://box.tailnet.ts.net:3773/") });

    expect(isHostedStaticApp(new URL("https://hosted-app.t4.invalid/"))).toBe(false);
    expect(configuredHostedAppUrl()).toBe("https://box.tailnet.ts.net:3773");
  });
});

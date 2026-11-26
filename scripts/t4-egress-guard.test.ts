import { describe, expect, it } from "vite-plus/test";

import { classify, extractHosts } from "./t4-egress-guard.ts";

const list = {
  denied: ["t3.codes", "posthog"],
  deniedLiterals: [],
  allowed: { providers: ["api.anthropic.com"], tailnet: ["*.ts.net"] },
};

describe("t4 egress guard", () => {
  it("extracts hosts from http and websocket URLs", () => {
    expect(
      extractHosts(`fetch("https://Ingest.T3.codes/batch/"); new WebSocket("wss://box.ts.net/ws")`),
    ).toEqual(["ingest.t3.codes", "box.ts.net"]);
  });

  it.each([
    ["ingest.t3.codes", "denied"],
    ["us.i.posthog.com", "denied"],
    ["api.anthropic.com", "allowed"],
    ["machine.tailnet.ts.net", "allowed"],
    ["127.0.0.1", "allowed"],
    ["relay.invalid", "allowed"],
    ["new-vendor.example.org", "unreviewed"],
  ] as const)("classifies %s as %s", (host, verdict) => {
    expect(classify(host, list)).toBe(verdict);
  });
});

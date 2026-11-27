import { describe, expect, it } from "vite-plus/test";

import { parseT4EgressProof, resolveT4RemoteAccess } from "./privacy";

const configWith = (
  directEndpoints: ReadonlyArray<{ kind: "lan" | "tailnet"; httpBaseUrl: string }>,
) => ({ directEndpoints });

describe("parseT4EgressProof", () => {
  it.each([
    ["", null],
    ['""', null],
    ["not json", null],
    ['{"commit":"zzzz","files":1,"denied":0,"unreviewed":0}', null],
    ['{"commit":"abc1234","files":1,"denied":"0","unreviewed":0}', null],
    [
      '{"commit":"abc1234","files":4477,"denied":0,"unreviewed":0}',
      { commit: "abc1234", files: 4477, denied: 0, unreviewed: 0 },
    ],
  ])("reads %j", (raw, expected) => {
    expect(parseT4EgressProof(raw)).toEqual(expected);
  });
});

describe("resolveT4RemoteAccess", () => {
  it("separates loopback, tailnet, and a LAN endpoint from an older server", () => {
    expect(resolveT4RemoteAccess(null)).toEqual({ kind: "unknown" });
    expect(resolveT4RemoteAccess(configWith([]))).toEqual({ kind: "loopback" });
    expect(
      resolveT4RemoteAccess(configWith([{ kind: "tailnet", httpBaseUrl: "https://m.ts.net" }])),
    ).toEqual({ kind: "tailnet", url: "https://m.ts.net" });
    expect(
      resolveT4RemoteAccess(
        configWith([
          { kind: "tailnet", httpBaseUrl: "https://m.ts.net" },
          { kind: "lan", httpBaseUrl: "http://192.168.1.2:3773" },
        ]),
      ),
    ).toEqual({ kind: "lan" });
  });
});

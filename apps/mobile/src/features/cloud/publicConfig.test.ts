import { describe, expect, it } from "vite-plus/test";

import {
  hasCloudPublicConfig,
  hasTracingPublicConfig,
  resolveCloudPublicConfig,
} from "./publicConfig";

describe("resolveCloudPublicConfig", () => {
  it("is always inert so no T3 Connect, Clerk or trace export is reachable", () => {
    const config = resolveCloudPublicConfig();
    expect(config).toEqual({
      clerk: { publishableKey: null, jwtTemplate: null },
      relay: { url: null },
      observability: { tracesUrl: null, tracesDataset: null, tracesToken: null },
    });
    expect(hasCloudPublicConfig()).toBe(false);
    expect(hasTracingPublicConfig(config)).toBe(false);
  });
});

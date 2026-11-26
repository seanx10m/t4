import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { hasCloudPublicConfig, resolveRelayTracingConfig } from "./publicConfig.ts";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("hasCloudPublicConfig", () => {
  it.each(["https://example.com", "https://tenant.clerk.accounts.dev"])(
    "stays off in T4 even with a full Clerk and relay config on %s",
    (origin) => {
      vi.stubEnv("VITE_CLERK_PUBLISHABLE_KEY", `pk_live_${btoa("clerk.example.com$")}`);
      vi.stubEnv("VITE_CLERK_JWT_TEMPLATE", "t3-relay");
      vi.stubEnv("VITE_T3CODE_RELAY_URL", "https://relay.example.test");
      vi.stubEnv("VITE_RELAY_OTLP_TRACES_URL", "https://traces.example.test");
      vi.stubEnv("VITE_RELAY_OTLP_TRACES_DATASET", "dataset");
      vi.stubEnv("VITE_RELAY_OTLP_TRACES_TOKEN", "token");
      vi.stubGlobal("window", { location: new URL(origin) });

      expect(hasCloudPublicConfig()).toBe(false);
      expect(resolveRelayTracingConfig()).toBeNull();
    },
  );

  it("stays off in the Electron auth shell", () => {
    vi.stubGlobal("window", { location: new URL("file:///app/index.html"), desktopBridge: {} });

    expect(hasCloudPublicConfig()).toBe(false);
  });
});

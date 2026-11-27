import { FEATURE_FLAGS, FEATURE_PROFILES } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { isFeatureEnabled, resolveFeatures } from "./featureFlags.ts";

const resolved = (input: Parameters<typeof resolveFeatures>[0]) => {
  const result = resolveFeatures(input);
  if (!result.ok) throw new Error(result.message);
  return result.features;
};

describe("resolveFeatures", () => {
  it("turns nothing off without a profile, like upstream", () => {
    expect(resolved({})).toEqual({ profile: "full", disabled: [] });
    expect(resolved({ profile: " " })).toEqual({ profile: "full", disabled: [] });
  });

  it("turns off what cowork-lite lists", () => {
    const features = resolved({ profile: "cowork-lite" });
    expect(features.disabled).toEqual([...FEATURE_PROFILES["cowork-lite"].off].sort());
    expect(isFeatureEnabled(features, "panel.terminal")).toBe(false);
    expect(isFeatureEnabled(features, "panel.files")).toBe(true);
  });

  it("applies overrides in order over the profile", () => {
    const features = resolved({
      profile: "cowork-lite",
      overrides: "+panel.terminal, -panel.files,panel.diff",
    });
    expect(isFeatureEnabled(features, "panel.terminal")).toBe(true);
    expect(isFeatureEnabled(features, "panel.files")).toBe(false);
    expect(isFeatureEnabled(features, "panel.diff")).toBe(true);
  });

  it("fails on an unknown profile or flag instead of skipping it", () => {
    expect(resolveFeatures({ profile: "nope" }).ok).toBe(false);
    expect(resolveFeatures({ overrides: "-panel.nope" }).ok).toBe(false);
    expect(resolveFeatures({ overrides: "-toString" }).ok).toBe(false);
  });

  it("only lists registered flags in profiles", () => {
    for (const profile of Object.values(FEATURE_PROFILES)) {
      for (const flag of profile.off) expect(Object.hasOwn(FEATURE_FLAGS, flag)).toBe(true);
    }
  });
});

describe("isFeatureEnabled", () => {
  it("is on when the server sent no features", () => {
    expect(isFeatureEnabled(undefined, "panel.terminal")).toBe(true);
  });

  it("ignores disabled ids this build does not know", () => {
    expect(isFeatureEnabled({ profile: "x", disabled: ["future.flag"] }, "panel.diff")).toBe(true);
  });
});

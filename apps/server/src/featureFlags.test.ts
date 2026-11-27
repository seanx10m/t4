import { ProviderDriverKind } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { disabledProviderReason } from "./featureFlags.ts";

const cursor = ProviderDriverKind.make("cursor");
const codex = ProviderDriverKind.make("codex");
const coworkLite = { profile: "cowork-lite", disabled: ["provider.cursor"] };

describe("disabledProviderReason", () => {
  it("blocks a driver whose provider flag is off", () => {
    expect(disabledProviderReason(coworkLite, cursor)).toBe(
      'Cursor provider is turned off by this server\'s "cowork-lite" feature profile.',
    );
  });

  it("leaves drivers without a flag, and every driver without a profile, alone", () => {
    expect(disabledProviderReason(coworkLite, codex)).toBeUndefined();
    expect(disabledProviderReason(undefined, cursor)).toBeUndefined();
  });
});

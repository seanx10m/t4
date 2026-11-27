import { describe, expect, it } from "vite-plus/test";

import { bumpVersion, publishCommand, resolveSignIdentity } from "./t4-release.ts";

describe("t4 release", () => {
  it.each([
    ["0.1.11", "patch", "0.1.12"],
    ["0.1.11", "minor", "0.2.0"],
    ["0.1.11", "major", "1.0.0"],
  ] as const)("bumps %s by %s", (version, bump, expected) => {
    expect(bumpVersion(version, bump)).toBe(expected);
  });

  it("skips revoked identities", () => {
    const output = [
      `  1) 2CA5F3C9B21B308CD1EBB7E95BD0CF3BFD1F96A9 "Apple Development: a@b.com (X)" (CSSMERR_TP_CERT_REVOKED)`,
      `  2) B6C1C96FDF9FA87B0F90FD4F76FB1362F3892AA6 "Apple Development: a@b.com (X)"`,
    ].join("\n");
    expect(resolveSignIdentity(output)).toBe("B6C1C96FDF9FA87B0F90FD4F76FB1362F3892AA6");
  });

  it("prints a gh release command for the configured repository", () => {
    const command = publishCommand({
      repository: "o/r",
      version: "1.2.3",
      branch: "main",
      files: ["/r/a.dmg", "/r/latest-mac.yml"],
    });
    expect(command).toContain("--repo o/r");
    expect(command).toContain('"/r/latest-mac.yml"');
  });
});

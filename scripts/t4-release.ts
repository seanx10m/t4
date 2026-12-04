// T4: cut a signed arm64 macOS release locally. Builds and verifies, then PRINTS the publish
// commands; it never pushes or publishes.
// @effect-diagnostics nodeBuiltinImport:off - Standalone release script with no Effect runtime.
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import * as NodeProcess from "node:process";

const root = NodePath.join(import.meta.dirname, "..");
const DEFAULT_REPOSITORY = "seanx10m/t4";
const PUBLISH_REMOTE = "public";
const PUBLISH_BRANCH = "main";
const RELEASE_BRANCHES = ["t4/sovereign", "main"];

function run(command: string, args: ReadonlyArray<string>, env?: NodeJS.ProcessEnv): string {
  return NodeChildProcess.execFileSync(command, [...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "inherit"],
  });
}

export function bumpVersion(version: string, bump: "patch" | "minor" | "major"): string {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`Unsupported version '${version}'; expected x.y.z.`);
  const [major, minor, patch] = match.slice(1).map(Number) as [number, number, number];
  if (bump === "major") return `${major + 1}.0.0`;
  if (bump === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

export function resolveSignIdentity(findIdentityOutput: string): string | undefined {
  for (const line of findIdentityOutput.split("\n")) {
    if (line.includes("CSSMERR_")) continue;
    const match =
      /^\s*\d+\)\s+([0-9A-F]{40})\s+"(?:Apple Development|Developer ID Application):/.exec(line);
    if (match) return match[1];
  }
  return undefined;
}

export function publishCommand(input: {
  repository: string;
  version: string;
  branch: string;
  files: ReadonlyArray<string>;
}): string {
  return [
    `gh release create v${input.version} \\`,
    `  --repo ${input.repository} --target ${input.branch} --title "T4 Code ${input.version}" --generate-notes \\`,
    ...input.files.map(
      (file, index) => `  "${file}"${index < input.files.length - 1 ? " \\" : ""}`,
    ),
  ].join("\n");
}

function main(): void {
  const args = process.argv.slice(2);
  const bump = (args.find((arg) => arg.startsWith("--bump="))?.slice(7) ?? "patch") as
    | "patch"
    | "minor"
    | "major";
  const repository = process.env.T3CODE_DESKTOP_UPDATE_REPOSITORY?.trim() || DEFAULT_REPOSITORY;

  const branch = run("git", ["rev-parse", "--abbrev-ref", "HEAD"]).trim();
  if (!RELEASE_BRANCHES.includes(branch)) {
    throw new Error(`Release from ${RELEASE_BRANCHES.join(" or ")}, not '${branch}'.`);
  }
  if (run("git", ["status", "--porcelain"]).trim() !== "") {
    throw new Error("Working tree is not clean. Commit or discard changes first.");
  }

  const identity =
    process.env.T4_MAC_SIGN_IDENTITY?.trim() ||
    resolveSignIdentity(run("security", ["find-identity", "-v", "-p", "codesigning"]));
  if (!identity) throw new Error("No valid codesigning identity. Set T4_MAC_SIGN_IDENTITY.");

  const desktopManifest = JSON.parse(
    NodeFS.readFileSync(NodePath.join(root, "apps/desktop/package.json"), "utf8"),
  ) as { version: string };
  const version = bumpVersion(desktopManifest.version, bump);

  run("node", ["scripts/update-release-package-versions.ts", version]);
  run("git", ["commit", "-am", `chore(release): v${version}`]);

  const outputDir = NodePath.join(root, "release");
  NodeFS.rmSync(outputDir, { recursive: true, force: true });
  run("pnpm", ["run", "dist:desktop:dmg", "--arch", "arm64", "--build-version", version], {
    T4_MAC_SIGN_IDENTITY: identity,
  });
  run("node", ["scripts/t4-egress-guard.ts"]);

  const files = NodeFS.readdirSync(outputDir)
    .filter((name) => /\.(dmg|zip|blockmap)$/.test(name) || name === "latest-mac.yml")
    .toSorted()
    .map((name) => NodePath.join(outputDir, name));

  NodeProcess.stdout.write(`\nBuilt T4 Code ${version}. Review, then run:\n\n`);
  NodeProcess.stdout.write(`git push ${PUBLISH_REMOTE} HEAD:${PUBLISH_BRANCH}\n\n`);
  NodeProcess.stdout.write(
    `${publishCommand({ repository, version, branch: PUBLISH_BRANCH, files })}\n`,
  );
}

if (import.meta.main) main();

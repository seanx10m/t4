// T4: fails when runtime source names a host T4 must never contact, or a host
// nobody has reviewed yet. Upstream syncs run this so new phone-homes surface.
// @effect-diagnostics nodeBuiltinImport:off - Standalone CI script with no Effect runtime.
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

const root = NodePath.join(import.meta.dirname, "..");
const listPath = NodePath.join(root, "scripts/t4-egress-allowlist.json");

interface EgressList {
  denied: string[];
  deniedLiterals: string[];
  allowed: Record<string, string[]>;
}

const RUNTIME_PATHS = [
  "apps/server/src",
  "apps/web/src",
  "apps/web/index.html",
  "apps/web/vite.config.ts",
  "apps/desktop/src",
  "apps/mobile/src",
  "apps/mobile/app.config.ts",
  "packages",
  ".env.example",
];

const SKIP =
  /(\.(test|spec)\.[cm]?[jt]sx?$|\.browser\.test\.|\/__tests__\/|\/test\/|\/fixtures?\/|\/i18n\/|\/locales\/|\.md$|\.snap$|\/README)/;
const URL_HOST = /\b(?:https?|wss?):\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi;

export function extractHosts(text: string): string[] {
  return [...text.matchAll(URL_HOST)].map((m) => m[1]!.toLowerCase());
}

export function matches(host: string, pattern: string): boolean {
  if (pattern.startsWith("*.")) return host === pattern.slice(2) || host.endsWith(pattern.slice(1));
  return host === pattern;
}

export function classify(host: string, list: EgressList): "denied" | "allowed" | "unreviewed" {
  if (/^(127\.|0\.0\.0\.0$|localhost$)/.test(host)) return "allowed";
  if (host.endsWith(".invalid") || host.endsWith(".test") || host.endsWith(".localhost")) {
    return "allowed";
  }
  if (list.denied.some((p) => host.includes(p.replace(/^\*\./, "")))) return "denied";
  const allowed = Object.values(list.allowed).flat();
  return allowed.some((p) => matches(host, p)) ? "allowed" : "unreviewed";
}

const print = (line: string) => process.stdout.write(`${line}\n`);

export interface EgressScan {
  readonly files: number;
  /** verdict + host (or literal) -> files naming it. */
  readonly found: ReadonlyMap<string, ReadonlySet<string>>;
}

export function scanEgress(): EgressScan {
  const list = JSON.parse(NodeFS.readFileSync(listPath, "utf8")) as EgressList;
  const files = NodeChildProcess.execFileSync("git", ["ls-files", "-z", "--", ...RUNTIME_PATHS], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\0")
    .filter((f) => f && !SKIP.test(f) && /\.([cm]?[jt]sx?|json|html|example)$/.test(f));

  const found = new Map<string, Set<string>>();
  for (const file of files) {
    let text: string;
    try {
      text = NodeFS.readFileSync(NodePath.join(root, file), "utf8");
    } catch {
      continue;
    }
    for (const literal of list.deniedLiterals) {
      if (!text.includes(literal)) continue;
      const key = `denied\t${literal}`;
      if (!found.has(key)) found.set(key, new Set());
      found.get(key)!.add(file);
    }
    for (const host of extractHosts(text)) {
      const verdict = classify(host, list);
      if (verdict === "allowed") continue;
      const key = `${verdict}\t${host}`;
      if (!found.has(key)) found.set(key, new Set());
      found.get(key)!.add(file);
    }
  }
  return { files: files.length, found };
}

function main() {
  const { files, found } = scanEgress();
  if (found.size === 0) {
    print(`t4 egress guard: ${files} files clean`);
    return;
  }
  for (const [key, where] of [...found].sort()) {
    const [verdict, host] = key.split("\t");
    print(`${verdict}: ${host}\n  ${[...where].slice(0, 5).join("\n  ")}`);
  }
  print(
    "\nDenied hosts must be removed. Unreviewed hosts: confirm they are provider, user-owned or link-only,\nthen add them to scripts/t4-egress-allowlist.json under the right category.",
  );
  process.exitCode = 1;
}

if (process.argv[1] === import.meta.filename) main();

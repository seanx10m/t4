// T4: result of the egress guard, baked into the web build so the app can show it.
// @effect-diagnostics nodeBuiltinImport:off - Build-time script with no Effect runtime.
import * as NodeChildProcess from "node:child_process";

import { scanEgress } from "../t4-egress-guard.ts";

export interface T4EgressProof {
  readonly commit: string;
  readonly files: number;
  readonly denied: number;
  readonly unreviewed: number;
}

/** Null when the source is not a git checkout; the app then falls back to a link. */
export function resolveT4EgressProof(): T4EgressProof | null {
  try {
    const { files, found } = scanEgress();
    const verdicts = [...found.keys()].map((key) => key.split("\t")[0]);
    const commit = NodeChildProcess.execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      cwd: import.meta.dirname,
      encoding: "utf8",
    }).trim();
    return {
      commit,
      files,
      denied: verdicts.filter((verdict) => verdict === "denied").length,
      unreviewed: verdicts.filter((verdict) => verdict === "unreviewed").length,
    };
  } catch {
    return null;
  }
}

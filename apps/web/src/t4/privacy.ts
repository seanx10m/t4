/** t4 fork: what the "What T4 talks to" panel shows. */
import type { ServerDirectEndpoint } from "@t3tools/contracts";

export interface T4EgressProofView {
  readonly commit: string;
  readonly files: number;
  readonly denied: number;
  readonly unreviewed: number;
}

const T4_REPOSITORY_URL = "https://github.com/seanx10m/t4";
export const T4_EGRESS_GUARD_URL = `${T4_REPOSITORY_URL}/blob/main/scripts/t4-egress-guard.ts`;
export const t4CommitUrl = (commit: string) => `${T4_REPOSITORY_URL}/commit/${commit}`;

/** Reads the guard result the build baked in; null when the build had none or it is malformed. */
export function parseT4EgressProof(raw: string): T4EgressProofView | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const { commit, files, denied, unreviewed } = value as Record<string, unknown>;
    if (
      typeof commit !== "string" ||
      !/^[0-9a-f]{4,40}$/.test(commit) ||
      typeof files !== "number" ||
      typeof denied !== "number" ||
      typeof unreviewed !== "number"
    ) {
      return null;
    }
    return { commit, files, denied, unreviewed };
  } catch {
    return null;
  }
}

export type T4RemoteAccess =
  | { readonly kind: "unknown" }
  | { readonly kind: "loopback" }
  | { readonly kind: "tailnet"; readonly url: string }
  // Only a server that predates the Tailscale-only rule reports this.
  | { readonly kind: "lan" };

export function resolveT4RemoteAccess(
  config: { readonly directEndpoints?: ReadonlyArray<ServerDirectEndpoint> } | null,
): T4RemoteAccess {
  if (config === null) return { kind: "unknown" };
  const endpoints = config.directEndpoints ?? [];
  if (endpoints.some((endpoint) => endpoint.kind === "lan")) return { kind: "lan" };
  const tailnet = endpoints.find((endpoint) => endpoint.kind === "tailnet");
  return tailnet ? { kind: "tailnet", url: tailnet.httpBaseUrl } : { kind: "loopback" };
}

import type { FeatureFlagId } from "@t3tools/contracts";
import { isFeatureEnabled } from "@t3tools/shared/featureFlags";
import * as Effect from "effect/Effect";
// oxlint-disable-next-line t3code/no-raw-mcp-registration -- forwards McpHttpServer's registrations unchanged and only drops disabled tools.
import { McpServer } from "effect/ai";

import { loadResolvedFeatures } from "../featureFlags.ts";
import { PreviewControlsToolkit } from "./toolkits/previewControls/tools.ts";
import { PreviewToolkit } from "./toolkits/preview/tools.ts";
import { WorktreeToolkit } from "./toolkits/worktree/tools.ts";

/**
 * t4 fork: the `mcp.*` flag that owns each tool, taken from whole toolkits so a tool added
 * upstream follows its toolkit. `mcp.terminal` owns nothing: T3 has no terminal MCP tools.
 */
const TOOL_FLAGS: ReadonlyMap<string, FeatureFlagId> = new Map([
  ...Object.keys(WorktreeToolkit.tools).map((name) => [name, "mcp.worktree"] as const),
  ...[...Object.keys(PreviewToolkit.tools), ...Object.keys(PreviewControlsToolkit.tools)].map(
    (name) => [name, "mcp.preview-automation"] as const,
  ),
]);

/**
 * Skips registering tools whose flag is off, so they are neither listed nor callable; a call
 * gets the MCP server's unknown-tool error. No profile registers everything, as upstream does.
 */
export const withFeatureGate = Effect.fn("McpFeatureGate.withFeatureGate")(function* <A, E, R>(
  registration: Effect.Effect<A, E, R>,
) {
  const features = yield* loadResolvedFeatures;
  if (features === undefined) return yield* registration;
  const server = yield* McpServer.McpServer;
  const gatedServer = McpServer.McpServer.of({
    ...server,
    addTool: Effect.fn("McpServer.addTool")(function* (options) {
      const flag = TOOL_FLAGS.get(options.tool.name);
      if (flag !== undefined && !isFeatureEnabled(features, flag)) return;
      // oxlint-disable-next-line t3code/no-raw-mcp-registration -- the registration McpHttpServer made, passed through.
      yield* server.addTool(options);
    }),
  });
  return yield* registration.pipe(Effect.provideService(McpServer.McpServer, gatedServer));
});

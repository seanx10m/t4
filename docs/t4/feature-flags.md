# t4 feature flags

Fork-only. One registry of switchable features, a few named profiles, checks at central choke points.
Goal: t4 can later ship as a non-coding assistant (`cowork-lite`) without forking the UI.
No profile set means upstream behavior, byte for byte.

## Shape

| Piece                             | Where                                    | Role                                                                                                                                                                                                      |
| --------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registry + profiles + wire schema | `packages/contracts/src/featureFlags.ts` | `FEATURE_FLAGS` (id, group, description), `FEATURE_PROFILES` (what each profile turns **off**), `ResolvedFeatures`                                                                                        |
| Resolution + evaluation           | `packages/shared/src/featureFlags.ts`    | `resolveFeatures({profile, overrides})`, `isFeatureEnabled(features, flag)`. Pure, so server, web, desktop, and mobile share it. Lives in `shared`, not `client-runtime`, because the server needs it too |
| Server source                     | `apps/server/src/featureFlags.ts`        | Reads env, resolves once per config load                                                                                                                                                                  |
| Wire                              | `ServerConfig.features` (optional)       | `{ profile, disabled: string[] }`                                                                                                                                                                         |
| Web hook                          | `apps/web/src/state/features.ts`         | `useFeature(flag, environmentId?)`                                                                                                                                                                        |

Rules that keep merges cheap:

- Flags are on by default. Profiles list what they turn off, so a flag added upstream-side or later is on everywhere until a profile opts out.
- A choke point is one `&&` on an existing availability boolean, never a new branch inside a feature.
- Unknown profile or flag in config is a startup defect (fail closed). Unknown ids from a newer server are ignored by an older client.
- Absent `features` (upstream server, no profile) means everything is on.

## Selecting a profile

1. Env on the server: `T3CODE_FEATURE_PROFILE=cowork-lite`, plus optional `T3CODE_FEATURES=-panel.files,+panel.diff` (applied in order after the profile).
2. Later: a `featureProfile` key in `settings.json`, and a `limits.features` entry in the managed policy so an administrator can lock it (the policy file already rejects unknown keys, which fits fail closed).

Surfaces:

- Web and desktop: the desktop app hosts a server, so it sets the env when it launches the backend. The web client just reads `ServerConfig.features`.
- Remote: the flags belong to the environment, not the client. Each environment reports its own, so `useFeature(flag, environmentId)` is per environment. A cowork-lite client pointed at a full server shows the server's features; hard restriction is the server's job.
- Mobile: same `ServerConfig.features` plus `isFeatureEnabled` from `@t3tools/shared/featureFlags`. No mobile wiring in this PR.

## Enforcement

UI hiding is convenience. The server enforces what an agent or a client could otherwise reach:

- MCP tools: `withFeatureGate` (`apps/server/src/mcp/featureGate.ts`) wraps both registration paths in `McpHttpServer.ts` and skips tools whose `mcp.*` flag is off. A skipped tool is not listed, and a call to it gets the MCP server's `Tool '<name>' not found`. Effect's MCP core treats an unlisted tool as unknown, so there is no listed-but-denied state, and every call path (HTTP, in-process, peer forwarding) goes through registration.
- Tool ownership is by toolkit, so a tool added upstream follows its toolkit: `mcp.worktree` owns `WorktreeToolkit`; `mcp.preview-automation` owns `PreviewToolkit` (`preview_*`) and `PreviewControlsToolkit` (`t3_preview_list`, `t3_preview_close`). `mcp.terminal` owns nothing, since T3 has no terminal MCP tools; it is a placeholder for one.
- Providers: `disabledProviderReason` (`apps/server/src/featureFlags.ts`) joins the managed policy's `disallowedDriverReason` in `ProviderInstanceRegistryHydration.ts`. A driver whose `provider.<driver>` flag is off is listed as unavailable with that reason, exactly as `allowedDrivers` does, so its threads explain why instead of losing their provider.
- RPC: not enforced yet. A handler for a disabled feature should return the managed policy's denial; until then a client that ignores `ServerConfig.features` can still call it.

Without a profile, both gates resolve to "everything on" and the server registers and lists what upstream does.

## Flags and choke points

`*` = wired.

| Flag                                                             | Choke point                                                                                 |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `panel.terminal` *                                               | `ChatView` `canOperateTerminal` (drawer, panel terminal, script runner)                     |
| `panel.diff` *                                                   | `ChatView` `diffAvailable` on the right panel                                               |
| `panel.files`                                                    | right panel `filesAvailable`                                                                |
| `panel.browser`                                                  | right panel `browserAvailable`                                                              |
| `panel.pull-request`                                             | right panel `pullRequestAvailable` and `pullRequestsAvailable`; `_chat.pull-requests` route |
| `panel.device`                                                   | right panel `deviceAvailable`                                                               |
| `git.controls`                                                   | `showGitControls` in the composer and header                                                |
| `git.worktrees`                                                  | worktree env-mode picker; `_chat.settings.worktrees`                                        |
| `git.pull-requests`                                              | PR create and review entry points                                                           |
| `git.checkpoints`                                                | checkpoint restore and turn-diff actions                                                    |
| `composer.runtime-mode`                                          | runtime mode picker (`ChatComposer`); server clamp on thread create                         |
| `composer.plan-mode`                                             | interaction mode toggle                                                                     |
| `composer.terminal-context`                                      | terminal context chips and `onAddTerminalContext`                                           |
| `settings.source-control`                                        | settings nav item and `_chat.settings.source-control` route                                 |
| `settings.worktrees`                                             | settings nav and `_chat.settings.worktrees` route                                           |
| `settings.keybindings`                                           | settings nav and `_chat.settings.keybindings` route                                         |
| `settings.diffs`                                                 | settings nav and `_chat.settings.diffs` route                                               |
| `settings.developer`                                             | nav and routes for diagnostics, labs, beta, maintenance                                     |
| `palette.git`                                                    | command list assembly in `CommandPalette.logic.ts`                                          |
| `palette.terminal`                                               | same                                                                                        |
| `mcp.terminal`                                                   | none yet (no terminal MCP tools)                                                            |
| `mcp.worktree` *                                                 | `WorktreeToolkit` registration                                                              |
| `mcp.preview-automation` *                                       | `PreviewToolkit` and `PreviewControlsToolkit` registration                                  |
| `provider.cursor`, `.opencode`, `.antigravity`, `.kiro`, `.pi` * | provider registry filter                                                                    |

Settings routes: nav item hidden by the flag, and the route redirects to the settings index when off, so a bookmarked URL does not render a hidden panel.

## Profiles

- `full` (default): nothing off.
- `cowork-lite`: off are `panel.terminal`, `.diff`, `.pull-request`, `.device`, all `git.*`, `composer.runtime-mode`, `composer.terminal-context`, the `settings.*` developer-facing set, `palette.git`, `palette.terminal`, `mcp.terminal`, `mcp.worktree`, and the code-only providers. Files, browser, plan mode, Codex, Claude, and Grok stay on.

## Adding a flag

1. Add it to `FEATURE_FLAGS`; list it under any profile that should turn it off.
2. Put `useFeature` (or a server filter) at the one existing choke point.
3. Add a row above.

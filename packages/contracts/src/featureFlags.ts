import * as Schema from "effect/Schema";

/**
 * t4 fork: the one registry of product features that can be switched off. A flag is on unless the
 * active profile or an override turns it off, so an unset profile behaves exactly like upstream.
 * Checks live at a few choke points (see docs/t4/feature-flags.md), never inside features.
 */
export const FEATURE_FLAGS = {
  "panel.terminal": { group: "panel", description: "Terminal drawer and terminal surfaces" },
  "panel.diff": { group: "panel", description: "Diff panel and turn diffs" },
  "panel.files": { group: "panel", description: "File tree and file preview surface" },
  "panel.browser": { group: "panel", description: "Embedded browser surface" },
  "panel.pull-request": { group: "panel", description: "Pull request surfaces" },
  "panel.device": { group: "panel", description: "Device surface" },
  "git.controls": { group: "git", description: "Branch, commit, and push controls" },
  "git.worktrees": { group: "git", description: "Worktree creation and switching" },
  "git.pull-requests": { group: "git", description: "Pull request creation and review" },
  "git.checkpoints": { group: "git", description: "Checkpoint diff and restore UI" },
  "composer.runtime-mode": { group: "composer", description: "Runtime mode picker" },
  "composer.plan-mode": { group: "composer", description: "Plan interaction mode" },
  "composer.terminal-context": { group: "composer", description: "Terminal selections as context" },
  "voice.readAloud": { group: "voice", description: "Read assistant messages aloud" },
  "settings.source-control": { group: "settings", description: "Source control settings" },
  "settings.worktrees": { group: "settings", description: "Worktree settings" },
  "settings.keybindings": { group: "settings", description: "Keybindings settings" },
  "settings.diffs": { group: "settings", description: "Diff settings" },
  "settings.developer": { group: "settings", description: "Diagnostics, labs, beta, maintenance" },
  "palette.git": { group: "palette", description: "Git and pull request palette commands" },
  "palette.terminal": { group: "palette", description: "Terminal palette commands" },
  "mcp.terminal": { group: "mcp", description: "Agent terminal tools" },
  "mcp.worktree": { group: "mcp", description: "Agent worktree tools" },
  "mcp.preview-automation": { group: "mcp", description: "Agent browser automation tools" },
  "provider.cursor": { group: "provider", description: "Cursor provider" },
  "provider.opencode": { group: "provider", description: "OpenCode provider" },
  "provider.antigravity": { group: "provider", description: "Antigravity provider" },
  "provider.kiro": { group: "provider", description: "Kiro provider" },
  "provider.pi": { group: "provider", description: "Pi provider" },
} as const satisfies Record<string, { group: string; description: string }>;

export type FeatureFlagId = keyof typeof FEATURE_FLAGS;

/** `full` switches nothing off. Profiles list what they turn off, so new flags default to on. */
export const FEATURE_PROFILES = {
  full: { description: "Everything on; identical to upstream.", off: [] },
  "cowork-lite": {
    description: "Knowledge-work assistant: no terminal, diff, git, or code-only providers.",
    off: [
      "panel.terminal",
      "panel.diff",
      "panel.pull-request",
      "panel.device",
      "git.controls",
      "git.worktrees",
      "git.pull-requests",
      "git.checkpoints",
      "composer.runtime-mode",
      "composer.terminal-context",
      "settings.source-control",
      "settings.worktrees",
      "settings.keybindings",
      "settings.diffs",
      "settings.developer",
      "palette.git",
      "palette.terminal",
      "mcp.terminal",
      "mcp.worktree",
      "provider.cursor",
      "provider.opencode",
      "provider.antigravity",
      "provider.kiro",
      "provider.pi",
    ],
  },
} as const satisfies Record<string, { description: string; off: ReadonlyArray<FeatureFlagId> }>;

export type FeatureProfileName = keyof typeof FEATURE_PROFILES;
export const DEFAULT_FEATURE_PROFILE: FeatureProfileName = "full";

/**
 * What the server tells clients: the profile name and the flags it resolved to off. Plain strings,
 * so a client older or newer than the server ignores flags it does not know instead of failing.
 */
export const ResolvedFeatures = Schema.Struct({
  profile: Schema.String,
  disabled: Schema.Array(Schema.String),
});
export type ResolvedFeatures = typeof ResolvedFeatures.Type;

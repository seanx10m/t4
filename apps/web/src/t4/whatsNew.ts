/**
 * t4 fork: the running list of what T4 has that T3 does not.
 *
 * Every t4 PR with a user-visible change adds one entry at the top.
 * Drop an entry when upstream ships the same thing.
 */
import { msg } from "gt-react";

export interface T4WhatsNewEntry {
  /** Stable id; the seen marker keys on it. */
  readonly id: string;
  readonly title: string;
  /** Resolve with `m()` where it renders. One or two sentences: what it does and where to find it. */
  readonly detail: string;
  /** seanx10m/t4 pull request number. */
  readonly pr: number;
}

export const T4_WHATS_NEW: ReadonlyArray<T4WhatsNewEntry> = [
  {
    id: "whats-new",
    title: msg("What's new in T4"),
    detail: msg(
      "This list. The megaphone button next to the update control shows what T4 adds over T3.",
    ),
    pr: 19,
  },
  {
    id: "own-app",
    title: msg("Runs next to T3"),
    detail: msg("T4 Code is its own app with its own data in ~/.t4, so T3 keeps working."),
    pr: 17,
  },
  {
    id: "logo",
    title: msg("T4 logo"),
    detail: msg("A T4 icon with a green 4, in the Dock, the sidebar and the browser tab."),
    pr: 18,
  },
  {
    id: "read-aloud",
    title: msg("Read replies aloud"),
    detail: msg(
      "A speaker button next to Copy reads an assistant reply aloud. Pick the voice engine in Settings > Voice > Read aloud.",
    ),
    pr: 16,
  },
  {
    id: "steer-before-start",
    title: msg("Steer during startup"),
    detail: msg(
      "A follow-up sent while a new thread is still starting joins the first turn instead of failing.",
    ),
    pr: 14,
  },
  {
    id: "artifacts",
    title: msg("Claude Artifacts setting"),
    detail: msg("Turn on the Artifact tool for Claude threads in Settings."),
    pr: 12,
  },
  {
    id: "project-filter-shortcut",
    title: msg("Project filter shortcut"),
    detail: msg(
      "Cmd+Alt+P opens the sidebar's project filter, and focus returns where it was when it closes.",
    ),
    pr: 11,
  },
  {
    id: "feature-flags",
    title: msg("Feature flags"),
    detail: msg("Turn T4 features on or off, with Full and Cowork-lite presets."),
    pr: 10,
  },
  {
    id: "worktree-branch",
    title: msg("Clear error for a taken branch"),
    detail: msg(
      "Launching a worktree thread on a branch that already exists stops with guidance instead of renaming it.",
    ),
    pr: 9,
  },
  {
    id: "reorder-providers",
    title: msg("Reorder providers"),
    detail: msg("Drag providers in the model picker. The top one becomes your default."),
    pr: 8,
  },
  {
    id: "claude-relogin",
    title: msg("Claude re-login reaches running threads"),
    detail: msg(
      "After you sign in to another Claude account, a running thread picks it up on its next turn.",
    ),
    pr: 6,
  },
  {
    id: "no-telemetry",
    title: msg("No telemetry by default"),
    detail: msg("Nothing is sent off this machine unless you opt in."),
    pr: 4,
  },
];

export const T4_WHATS_NEW_SEEN_KEY = "t4.whatsNew.seen";

/** Entries added since the viewer last opened the list, newest first. */
export function unseenT4WhatsNew(
  entries: ReadonlyArray<T4WhatsNewEntry>,
  seenIds: ReadonlySet<string>,
): ReadonlyArray<T4WhatsNewEntry> {
  return entries.filter((entry) => !seenIds.has(entry.id));
}

export function t4PullRequestUrl(pr: number): string {
  return `https://github.com/seanx10m/t4/pull/${pr}`;
}

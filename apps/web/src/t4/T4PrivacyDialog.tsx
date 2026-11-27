import { useAtomValue } from "@effect/atom-react";
import { T, useGT } from "gt-react";
import { ExternalLinkIcon, ShieldCheckIcon } from "lucide-react";
import type { ReactNode } from "react";

import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  DialogClose,
} from "../components/ui/dialog";
import { Button } from "../components/ui/button";
import { hasCloudPublicConfig } from "../cloud/publicConfig";
import { usePrimaryEnvironment } from "../state/environments";
import { openExternal } from "./openExternal";
import {
  parseT4EgressProof,
  resolveT4RemoteAccess,
  T4_EGRESS_GUARD_URL,
  t4CommitUrl,
  type T4RemoteAccess,
} from "./privacy";
import { closeT4Privacy, privacyOpenAtom } from "./t4Dialogs";

// Parsed once; the build bakes the value in.
const EGRESS_PROOF = parseT4EgressProof(import.meta.env.T4_EGRESS_PROOF);

/** Hosted once at the root, so the sidebar, Settings, and Cmd-K can open it. */
export function T4PrivacyDialogHost() {
  const open = useAtomValue(privacyOpenAtom);
  return open ? <T4PrivacyDialog /> : null;
}

function ExternalLink({ href, label }: { readonly href: string; readonly label: string }) {
  return (
    <a
      className="inline-flex items-center gap-1 rounded-sm underline underline-offset-2 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      href={href}
      onClick={(event) => {
        event.preventDefault();
        openExternal(href);
      }}
    >
      {label}
      <ExternalLinkIcon aria-hidden className="size-3 shrink-0" strokeWidth={2} />
    </a>
  );
}

function Group({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section>
      <h3 className="text-xs leading-5 font-semibold text-foreground">{title}</h3>
      <p className="text-xs leading-5 text-muted-foreground">{children}</p>
    </section>
  );
}

function Status({
  label,
  value,
  good,
}: {
  readonly label: string;
  readonly value: string;
  readonly good: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-xs leading-5">
      <span className="text-muted-foreground">{label}</span>
      <span className={good ? "text-success-foreground" : "text-warning-foreground"}>{value}</span>
    </div>
  );
}

function remoteAccessLabel(access: T4RemoteAccess, gt: ReturnType<typeof useGT>): string {
  switch (access.kind) {
    case "unknown":
      return gt("Not connected");
    case "loopback":
      return gt("This machine only");
    case "tailnet":
      return gt("Tailscale only ({url})", { url: access.url });
    case "lan":
      return gt("Local network is open");
  }
}

function T4PrivacyDialog() {
  const gt = useGT();
  const config = usePrimaryEnvironment()?.serverConfig ?? null;
  const access = resolveT4RemoteAccess(config);
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : closeT4Privacy())}>
      <DialogPopup className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            <span className="flex items-center gap-2">
              <ShieldCheckIcon aria-hidden className="size-4 text-success-foreground" />
              <T>What T4 talks to</T>
            </span>
          </DialogTitle>
          <DialogDescription>
            <T>
              T4 sends nothing to T3, t3.codes, or pingdotgg. It has no analytics and no crash
              reports.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="space-y-3">
            <Group title={gt("AI providers you use")}>
              <T>
                Claude Code, Codex, Cursor, and the other agents you turn on talk to their own APIs.
                T4 only starts them.
              </T>
            </Group>
            <Group title={gt("Updates")}>
              <T>Release files from GitHub (seanx10m/t4), only when you check for updates.</T>
            </Group>
            <Group title={gt("Your git hosts")}>
              <T>GitHub, GitLab, and other hosts you use, only for the git operations you run.</T>
            </Group>
            <Group title={gt("Your Tailscale network")}>
              <T>
                Remote access goes over your own tailnet or SSH. No relay, no hosted sign-in, no
                local network exposure.
              </T>
            </Group>
            <p className="text-xs leading-5 text-muted-foreground">
              <T>
                Provider CLIs have their own telemetry settings. Those live outside T4, so check
                each CLI.
              </T>
            </p>
            <div className="space-y-0.5 rounded-md border border-border/60 px-3 py-2">
              <Status
                good
                label={gt("T4 analytics")}
                value={gt("Off, no code path", { $context: "telemetry state" })}
              />
              <Status
                good={!hasCloudPublicConfig()}
                label={gt("Hosted sign-in and relay")}
                value={hasCloudPublicConfig() ? gt("Configured") : gt("Not configured")}
              />
              <Status
                good={access.kind !== "lan"}
                label={gt("Remote access")}
                value={remoteAccessLabel(access, gt)}
              />
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              {EGRESS_PROOF === null
                ? gt("A CI check scans the source for hosts T4 must never contact.")
                : gt(
                    "Checked at build, commit {commit}: {files} files scanned, {denied} denied hosts, {unreviewed} unreviewed.",
                    { ...EGRESS_PROOF },
                  )}{" "}
              {EGRESS_PROOF === null ? null : (
                <ExternalLink href={t4CommitUrl(EGRESS_PROOF.commit)} label={gt("View commit")} />
              )}{" "}
              <ExternalLink href={T4_EGRESS_GUARD_URL} label={gt("See the check")} />
            </p>
          </div>
        </DialogPanel>
        <DialogFooter variant="bare">
          <DialogClose render={<Button variant="outline" />}>
            <T>Close</T>
          </DialogClose>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

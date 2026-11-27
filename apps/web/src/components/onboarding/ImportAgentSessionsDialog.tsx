import { useAtomValue } from "@effect/atom-react";
import { T, useGT, useMessages, Var } from "gt-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { usePrimaryEnvironmentId } from "../../state/environments";
import { useProjectScans } from "../../onboarding/useProjectScans";
import type { WelcomeImportSelection } from "../../onboarding/welcomeState";
import { closeImportAgentSessions, importSessionsOpenAtom } from "../../t4/t4Dialogs";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { ScrollArea } from "../ui/scroll-area";
import { toastManager } from "../ui/toast";
import {
  ImportCandidateList,
  SCAN_LIMIT_MESSAGE,
  useImportSourcesLabel,
  useProjectImport,
} from "./WelcomePage";

// Nothing preselected: a returning user picks the projects, unlike first run.
const NOTHING_SELECTED: WelcomeImportSelection = { knownKeys: [], keys: [], optedOut: true };

/** Hosted once at the root, so Cmd-K and Settings can open it. */
export function ImportAgentSessionsDialogHost() {
  const open = useAtomValue(importSessionsOpenAtom);
  const environmentId = usePrimaryEnvironmentId();
  return open && environmentId !== null ? (
    <ImportAgentSessionsDialog environmentId={environmentId} />
  ) : null;
}

function ImportAgentSessionsDialog({
  environmentId,
}: {
  readonly environmentId: NonNullable<ReturnType<typeof usePrimaryEnvironmentId>>;
}) {
  const gt = useGT();
  const m = useMessages();
  const sourcesLabel = useImportSourcesLabel();
  const scans = useProjectScans([environmentId]);
  const scan = scans[0]!;
  // A scan can be 30 s old, and the session to import may have started since, so refresh once on open.
  const refreshScan = useEffectEvent(() => scan.refresh());
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- refresh the external scan once when the dialog opens
  useEffect(() => {
    refreshScan();
  }, []);
  const [selection, setSelection] = useState<WelcomeImportSelection>(NOTHING_SELECTED);
  const [isImporting, setIsImporting] = useState(false);
  const holdPageRef = useRef(false);
  const projectImport = useProjectImport({
    scans,
    importSelection: selection,
    onImportSelectionChange: setSelection,
    isImporting,
    setIsImporting,
    holdPageRef,
    onDone: async (_projectRef, importWarning, importedThreadCount = 0) => {
      closeImportAgentSessions();
      if (importWarning) {
        toastManager.add({
          type: "warning",
          title: gt("Some history was not imported"),
          description: importWarning,
          timeout: 0,
        });
      } else if (importedThreadCount > 0) {
        toastManager.add({
          type: "success",
          title: gt(
            "{count, plural, one {Imported {count} thread} other {Imported {count} threads}}",
            { count: importedThreadCount },
          ),
        });
      }
      return true;
    },
  });
  const { candidates, selected, selectedKeys, setSelectedKeys, canWrite, visibleImportError } =
    projectImport;
  const threadTotal = selected.reduce((total, candidate) => total + candidate.threadCount, 0);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isImporting) closeImportAgentSessions();
      }}
    >
      <DialogPopup className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            <T>Import agent sessions</T>
          </DialogTitle>
          <DialogDescription>
            <T>
              Pick projects to bring their <Var>{sourcesLabel}</Var> sessions into T4 as threads.
              Claude Code threads resume where the session left off.
            </T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          {scan.isPending && candidates.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              <T>Looking for sessions…</T>
            </p>
          ) : scan.error !== null && candidates.length === 0 ? (
            <div role="alert" className="flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">
                {gt("Could not check sessions. {error}", { error: scan.error })}
              </span>
              <Button variant="ghost" size="sm" onClick={scan.refresh}>
                <T>Retry</T>
              </Button>
            </div>
          ) : candidates.length === 0 ? (
            <p className="text-sm text-muted-foreground" role="status">
              <T>No sessions found.</T>
            </p>
          ) : (
            <fieldset className="min-w-0" disabled={isImporting}>
              <div className="flex items-center justify-between gap-3 px-2 text-xs text-muted-foreground">
                <span role="status">
                  {gt(
                    "{selected, plural, one {{selected} of {total} selected} other {{selected} of {total} selected}}",
                    { selected: selected.length, total: candidates.length },
                  )}
                </span>
                <Button variant="ghost" size="xs" onClick={scan.refresh}>
                  <T>Refresh</T>
                </Button>
              </div>
              <ScrollArea scrollFade className="mt-1 h-auto max-h-96">
                <div className="space-y-0.5 pr-3">
                  <ImportCandidateList
                    candidates={candidates}
                    selectedKeys={selectedKeys}
                    onSelectionChange={setSelectedKeys}
                  />
                </div>
              </ScrollArea>
            </fieldset>
          )}
          {scan.data?.truncated ? (
            <p className="pt-2 text-xs text-muted-foreground" role="status">
              {m(SCAN_LIMIT_MESSAGE)}
            </p>
          ) : null}
          {visibleImportError ? (
            <p className="pt-2 text-sm text-destructive">{m(visibleImportError)}</p>
          ) : null}
        </DialogPanel>
        <DialogFooter variant="bare">
          <DialogClose render={<Button variant="outline" disabled={isImporting} />}>
            <T>Cancel</T>
          </DialogClose>
          <Button
            disabled={!canWrite || selected.length === 0 || isImporting}
            onClick={() => void projectImport.runImport(selected)}
          >
            {isImporting
              ? gt("Importing…")
              : selected.length === 0
                ? gt("Import")
                : gt(
                    "{count, plural, one {Import {count} thread} other {Import {count} threads}}",
                    { count: threadTotal },
                  )}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

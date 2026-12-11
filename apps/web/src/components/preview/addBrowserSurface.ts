import {
  mapAtomCommandResult,
  type AtomCommandResult,
} from "@t3tools/client-runtime/state/runtime";
import type { ScopedThreadRef } from "@t3tools/contracts";

import { resolveDiscoveredServerUrl } from "~/browser/browserTargetResolver";
import type { BrowserSettingsReadError, OpenPreviewMutation } from "~/browser/openFileInPreview";
import { previewRuntimeFor } from "~/browser/previewRuntime";
import { recordVisitForThread } from "~/browserHistoryStore";
import { useRightPanelStore } from "~/rightPanelStore";

import { openPreviewSession } from "./openPreviewSession";

/** Without a url the tab opens on the new-tab page. */
export async function addBrowserSurface<E>(input: {
  readonly threadRef: ScopedThreadRef;
  readonly openPreview: OpenPreviewMutation<E>;
  readonly profileId?: string | undefined;
  readonly url?: string | undefined;
}): Promise<AtomCommandResult<void, E | BrowserSettingsReadError>> {
  const { threadRef, url } = input;
  const result = await openPreviewSession({
    openPreview: input.openPreview,
    threadRef,
    ...(input.profileId === undefined ? {} : { profileId: input.profileId }),
    ...(url === undefined
      ? {}
      : {
          url:
            previewRuntimeFor(threadRef.environmentId) === "server"
              ? url
              : resolveDiscoveredServerUrl(threadRef.environmentId, url),
        }),
  });
  return mapAtomCommandResult(result, (snapshot) => {
    if (url !== undefined) recordVisitForThread(threadRef, url, { profileId: snapshot.profileId });
    useRightPanelStore.getState().openBrowser(threadRef, snapshot.tabId);
  });
}

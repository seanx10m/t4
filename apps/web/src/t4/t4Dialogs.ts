import { Atom } from "effect/reactivity";

import { appAtomRegistry } from "../rpc/atomRegistry";

/** t4 fork: dialogs the sidebar, Settings, and Cmd-K open from anywhere. Hosted once at the root. */
const privacyOpenAtom = Atom.make(false).pipe(Atom.keepAlive, Atom.withLabel("t4:privacy-open"));
const importSessionsOpenAtom = Atom.make(false).pipe(
  Atom.keepAlive,
  Atom.withLabel("t4:import-sessions-open"),
);

export { importSessionsOpenAtom, privacyOpenAtom };

export const openT4Privacy = () => appAtomRegistry.set(privacyOpenAtom, true);
export const closeT4Privacy = () => appAtomRegistry.set(privacyOpenAtom, false);
export const openImportAgentSessions = () => appAtomRegistry.set(importSessionsOpenAtom, true);
export const closeImportAgentSessions = () => appAtomRegistry.set(importSessionsOpenAtom, false);

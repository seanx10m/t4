import { type ScopedThreadRef, selectThreadTodoList } from "@t3tools/contracts";

import { useClientSettings } from "../../hooks/useSettings";
import { useQuietThreadProjection, useServerConfigs } from "../../state/entities";
import { resolveThreadDetailsVisibility } from "./threadDetailsItems";

/** The thread's todo list while the Thread todos beta is on and Todos shows in thread details. */
export function useThreadTodoList(ref: ScopedThreadRef | null) {
  const configs = useServerConfigs();
  const enabled =
    ref !== null && configs.get(ref.environmentId)?.settings?.threadTodosEnabled === true;
  const visible = useClientSettings((settings) => resolveThreadDetailsVisibility(settings).todos);
  const structure = useQuietThreadProjection(enabled && visible ? ref : null);
  const list = structure === null ? null : selectThreadTodoList(structure.projection);
  return list === null || list.steps.length === 0 ? null : list;
}

export function todoProgress(list: { readonly steps: ReadonlyArray<{ readonly status: string }> }) {
  return {
    done: list.steps.filter((step) => step.status === "completed").length,
    total: list.steps.length,
  };
}

import * as Schema from "effect/Schema";

import { NonNegativeInt, PlanId, RunId, ThreadId, TrimmedNonEmptyString } from "./baseSchemas.ts";
import type { OrchestrationV2PlanArtifact, OrchestrationV2PlanStep } from "./orchestrationV2.ts";

/** The words `t3 todos` and Winy use; plans store them as pending, running, and completed. */
export const ThreadTodoState = Schema.Literals(["todo", "active", "done"]);
export type ThreadTodoState = typeof ThreadTodoState.Type;

const PLAN_STATUS_BY_STATE = {
  todo: "pending",
  active: "running",
  done: "completed",
} as const satisfies Record<ThreadTodoState, OrchestrationV2PlanStep["status"]>;

export const planStepStatusFromTodoState = (state: ThreadTodoState) => PLAN_STATUS_BY_STATE[state];

export const todoStateFromPlanStepStatus = (
  status: OrchestrationV2PlanStep["status"],
): ThreadTodoState => (status === "completed" ? "done" : status === "running" ? "active" : "todo");

const TodoText = TrimmedNonEmptyString.check(Schema.isMaxLength(200));
const TodoStepId = TrimmedNonEmptyString.check(Schema.isMaxLength(64));

export const ThreadTodoStepInput = Schema.Struct({
  id: Schema.optional(TodoStepId).annotate({
    description: "Short id for `step`. Default: 1, 2, 3.",
  }),
  text: TodoText,
  state: Schema.optional(ThreadTodoState),
});
export type ThreadTodoStepInput = typeof ThreadTodoStepInput.Type;

export const ThreadTodosAction = Schema.Literals(["new", "step", "clear", "show"]);
export type ThreadTodosAction = typeof ThreadTodosAction.Type;

export const ThreadTodosMcpInput = Schema.Struct({
  threadId: Schema.optional(ThreadId),
  action: ThreadTodosAction,
  title: Schema.optional(TodoText),
  steps: Schema.optional(Schema.Array(ThreadTodoStepInput).check(Schema.isMaxLength(50))),
  stepId: Schema.optional(TodoStepId),
  state: Schema.optional(ThreadTodoState),
}).check(
  Schema.makeFilter((input) => {
    switch (input.action) {
      case "new":
        return input.steps !== undefined && input.steps.length > 0
          ? true
          : "new needs at least one step.";
      case "step":
        return input.stepId !== undefined && input.state !== undefined
          ? true
          : "step needs stepId and state.";
      case "clear":
      case "show":
        return true;
    }
  }),
);
export type ThreadTodosMcpInput = typeof ThreadTodosMcpInput.Type;

export const ThreadTodosMcpResult = Schema.Struct({
  threadId: ThreadId,
  list: Schema.NullOr(
    Schema.Struct({
      planId: PlanId,
      title: Schema.NullOr(Schema.String),
      done: NonNegativeInt,
      total: NonNegativeInt,
      steps: Schema.Array(
        Schema.Struct({ id: Schema.String, text: Schema.String, state: ThreadTodoState }),
      ),
    }),
  ),
});
export type ThreadTodosMcpResult = typeof ThreadTodosMcpResult.Type;

export type ThreadTodoList = Extract<OrchestrationV2PlanArtifact, { readonly kind: "todo_list" }>;

/** One written list per thread, so `step` and `clear` always find it. */
export const threadTodosPlanId = (threadId: ThreadId) => PlanId.make(`todos:${threadId}`);

/**
 * The list a thread shows. A list written with `t3 todos` wins until it is
 * cleared; otherwise the agent's newest unreplaced list, by run, then by the
 * order the server sends (it keeps a run's current list last).
 */
export const selectThreadTodoList = (projection: {
  readonly plans: ReadonlyArray<OrchestrationV2PlanArtifact>;
  readonly runs: ReadonlyArray<{ readonly id: RunId; readonly ordinal: number }>;
}): ThreadTodoList | null => {
  const ordinalByRunId = new Map(projection.runs.map((run) => [run.id, run.ordinal]));
  let latest: ThreadTodoList | null = null;
  for (const plan of projection.plans) {
    if (plan.kind !== "todo_list" || plan.status === "superseded") continue;
    if (plan.id === threadTodosPlanId(plan.threadId)) return plan;
    const ordinal = plan.runId === null ? -1 : (ordinalByRunId.get(plan.runId) ?? -1);
    const latestOrdinal = latest?.runId == null ? -1 : (ordinalByRunId.get(latest.runId) ?? -1);
    if (latest === null || ordinal >= latestOrdinal) latest = plan;
  }
  return latest;
};

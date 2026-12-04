import {
  CommandId,
  OrchestratorMcpFailure,
  type OrchestrationV2ServerCommand,
  planStepStatusFromTodoState,
  selectThreadTodoList,
  type ThreadId,
  type ThreadTodosMcpInput,
  type ThreadTodosMcpResult,
  todoStateFromPlanStepStatus,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as ThreadManagementService from "../orchestration-v2/ThreadManagementService.ts";
import type { McpInvocationScope } from "./McpInvocationContext.ts";
import { dispatchFailure, threadNotFound } from "./threadAccess.ts";

/** Reads and writes a thread's todo list for `t3_thread_todos` and `t3 todos`. */
export class ThreadTodosMcpService extends Context.Service<
  ThreadTodosMcpService,
  {
    readonly run: (
      scope: McpInvocationScope,
      input: ThreadTodosMcpInput,
    ) => Effect.Effect<ThreadTodosMcpResult, OrchestratorMcpFailure>;
  }
>()("t3/mcp/ThreadTodosMcpService") {}

const failure = (code: OrchestratorMcpFailure["code"], message: string) =>
  new OrchestratorMcpFailure({ code, message });

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

type TodosUpdate = Extract<
  OrchestrationV2ServerCommand,
  { readonly type: "thread.todos.update" }
>["update"];

const toUpdate = (
  input: ThreadTodosMcpInput,
): Effect.Effect<TodosUpdate | null, OrchestratorMcpFailure> => {
  switch (input.action) {
    case "show":
      return Effect.succeed(null);
    case "clear":
      return Effect.succeed({ action: "clear" });
    case "step":
      return Effect.succeed({
        action: "step",
        stepId: input.stepId!,
        status: planStepStatusFromTodoState(input.state!),
      });
    case "new": {
      const steps = input.steps!.map((step, index) => ({
        id: step.id ?? String(index + 1),
        text: step.text,
        status: planStepStatusFromTodoState(step.state ?? "todo"),
      }));
      const ids = new Set(steps.map((step) => step.id));
      if (ids.size !== steps.length) {
        return Effect.fail(failure("invalid_request", "Step ids must be unique."));
      }
      return Effect.succeed({
        action: "new",
        steps,
        ...(input.title === undefined ? {} : { explanation: input.title }),
      });
    }
  }
};

const make = Effect.gen(function* () {
  const random = yield* SecureRandom.SecureRandom;
  const threadManagement = yield* ThreadManagementService.ThreadManagementService;

  const readList = (threadId: ThreadId) =>
    threadManagement.getThreadRecords(threadId, ["plans", "runs"], { turnItemTypes: [] }).pipe(
      Effect.mapError((error) => failure("orchestration_error", errorMessage(error))),
      Effect.map((projection): ThreadTodosMcpResult => {
        const list = selectThreadTodoList(projection);
        return {
          threadId,
          list:
            list === null
              ? null
              : {
                  planId: list.id,
                  title: list.explanation ?? null,
                  done: list.steps.filter((step) => step.status === "completed").length,
                  total: list.steps.length,
                  steps: list.steps.map((step) => ({
                    id: step.id,
                    text: step.text,
                    state: todoStateFromPlanStepStatus(step.status),
                  })),
                },
        };
      }),
    );

  const run = Effect.fn("ThreadTodosMcpService.run")(function* (
    scope: McpInvocationScope,
    input: ThreadTodosMcpInput,
  ) {
    if (!scope.capabilities.has("orchestration")) {
      return yield* failure(
        "capability_denied",
        "This MCP credential does not grant orchestration capabilities.",
      );
    }
    const threadId = input.threadId ?? scope.thread?.threadId;
    if (threadId === undefined) {
      return yield* failure(
        "target_required",
        "Pass threadId: this MCP client is not running inside a T3 thread.",
      );
    }
    const shell = yield* threadManagement
      .getThreadShell(threadId)
      .pipe(Effect.mapError((error) => failure("orchestration_error", errorMessage(error))));
    if (shell === null || shell.deletedAt !== null) {
      return yield* threadNotFound(
        threadManagement,
        scope,
        threadId,
        `Thread ${threadId} was not found.`,
      );
    }
    const update = yield* toUpdate(input);
    if (update !== null) {
      yield* threadManagement
        .dispatch({
          type: "thread.todos.update",
          commandId: CommandId.make(
            `command:mcp:${encodeURIComponent(scope.requestNamespace)}:todos:${yield* random.uuidV4()}`,
          ),
          threadId,
          update,
        })
        .pipe(Effect.mapError(dispatchFailure));
    }
    return yield* readList(threadId);
  });

  return ThreadTodosMcpService.of({ run });
});

export const layer = Layer.effect(ThreadTodosMcpService, make);

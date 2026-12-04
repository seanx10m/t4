import { assert, it } from "@effect/vitest";
import {
  CommandId,
  MessageId,
  NodeId,
  PlanId,
  ProjectId,
  ProviderDriverKind,
  ProviderInstanceId,
  selectThreadTodoList,
  ThreadId,
  threadTodosPlanId,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import type * as ProviderAdapter from "@t3tools/provider-core/server/ProviderAdapter";

import * as SqlitePersistence from "../persistence/Sqlite.ts";
import { CodexProviderCapabilitiesV2 } from "./Adapters/CodexAdapterV2.ts";
import * as EffectOutbox from "./EffectOutbox.ts";
import * as Orchestrator from "./Orchestrator.ts";
import * as ProjectionStore from "./ProjectionStore.ts";
import * as ProviderAdapterRegistry from "./ProviderAdapterRegistry.ts";
import * as ProviderReplayHarness from "./testkit/ProviderReplayHarness.ts";

const instanceId = ProviderInstanceId.make("codex");
const adapter = {
  instanceId,
  driver: ProviderDriverKind.make("codex"),
  getCapabilities: () => Effect.succeed(CodexProviderCapabilitiesV2),
  planSelectionTransition: () => Effect.succeed({ type: "apply_on_next_turn" as const }),
  openSession: () => Effect.die("No provider process needed for todos"),
} as ProviderAdapter.ProviderAdapterV2["Service"];
const layerDatabase = SqlitePersistence.layerMemory;
const layerTest = Layer.mergeAll(
  layerDatabase,
  ProjectionStore.layer.pipe(Layer.provide(layerDatabase)),
  EffectOutbox.layer.pipe(Layer.provide(layerDatabase)),
  ProviderReplayHarness.layerWithRegistry(
    { name: "thread-todos" },
    ProviderAdapterRegistry.layerFromAdapters([adapter]),
    { databaseLayer: layerDatabase, runEffectWorker: false },
  ),
);

const threadId = ThreadId.make("thread:todos");

const setup = Effect.gen(function* () {
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  yield* orchestrator.dispatch({
    type: "thread.create",
    commandId: CommandId.make("create-todos"),
    threadId,
    projectId: ProjectId.make("project:todos"),
    title: "Todos",
    modelSelection: { instanceId, model: "gpt-5.1-codex" },
    runtimeMode: "full-access",
    interactionMode: "default",
    branch: null,
    worktreePath: null,
    createdBy: "user",
    creationSource: "web",
  });
  return orchestrator;
});

const todos = (
  orchestrator: Orchestrator.OrchestratorV2["Service"],
  id: string,
  update: Extract<
    Parameters<Orchestrator.OrchestratorV2["Service"]["dispatch"]>[0],
    { readonly type: "thread.todos.update" }
  >["update"],
) =>
  orchestrator.dispatch({
    type: "thread.todos.update",
    commandId: CommandId.make(id),
    threadId,
    update,
  });

it.effect("writes a list that steps forward and clears", () =>
  Effect.gen(function* () {
    const orchestrator = yield* setup;
    const projections = yield* ProjectionStore.ProjectionStoreV2;
    // A list needs a turn to hang off.
    assert.isTrue(
      Exit.isFailure(
        yield* Effect.exit(
          todos(orchestrator, "todos-early", {
            action: "new",
            steps: [{ id: "a", text: "Read", status: "running" }],
          }),
        ),
      ),
    );

    yield* orchestrator.dispatch({
      type: "message.dispatch",
      commandId: CommandId.make("send-1"),
      threadId,
      messageId: MessageId.make("send-1"),
      text: "Build it",
      attachments: [],
      dispatchMode: { type: "defer_start" },
      createdBy: "user",
      creationSource: "web",
    });
    const [run] = (yield* projections.getThreadProjection(threadId)).runs;
    yield* todos(orchestrator, "todos-new", {
      action: "new",
      explanation: "Ship todos",
      steps: [
        { id: "a", text: "Read", status: "running" },
        { id: "b", text: "Build", status: "pending" },
      ],
    });
    yield* todos(orchestrator, "todos-a", { action: "step", stepId: "a", status: "completed" });
    yield* todos(orchestrator, "todos-b", { action: "step", stepId: "b", status: "running" });
    assert.isTrue(
      Exit.isFailure(
        yield* Effect.exit(
          todos(orchestrator, "todos-missing", {
            action: "step",
            stepId: "z",
            status: "completed",
          }),
        ),
      ),
    );

    const written = selectThreadTodoList(yield* projections.getThreadProjection(threadId));
    assert.equal(written?.id, threadTodosPlanId(threadId));
    assert.equal(written?.runId, run?.id);
    assert.equal(written?.explanation, "Ship todos");
    assert.deepEqual(
      written?.steps.map((step) => [step.id, step.status]),
      [
        ["a", "completed"],
        ["b", "running"],
      ],
    );

    yield* todos(orchestrator, "todos-clear", { action: "clear" });
    assert.isNull(selectThreadTodoList(yield* projections.getThreadProjection(threadId)));
  }).pipe(Effect.provide(layerTest)),
);

it("shows the written list over the agent's newer one, and the agent's newest otherwise", () => {
  const run = (id: string, ordinal: number) => ({ id: id as never, ordinal });
  const plan = (id: string, runId: string, status: "active" | "superseded" = "active") => ({
    id: PlanId.make(id),
    threadId,
    runId: runId as never,
    nodeId: NodeId.make(`node:${runId}`),
    status,
    kind: "todo_list" as const,
    steps: [],
  });
  const runs = [run("run:1", 1), run("run:2", 2)];
  const agentOld = plan("plan:b", "run:1");
  const agentNew = plan("plan:a", "run:2");
  const written = plan(threadTodosPlanId(threadId), "run:1");
  assert.equal(selectThreadTodoList({ runs, plans: [agentNew, agentOld] })?.id, agentNew.id);
  assert.equal(
    selectThreadTodoList({ runs, plans: [agentNew, written, agentOld] })?.id,
    written.id,
  );
  assert.equal(
    selectThreadTodoList({ runs, plans: [agentNew, { ...written, status: "superseded" }] })?.id,
    agentNew.id,
  );
});

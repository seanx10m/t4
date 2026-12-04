import {
  ThreadTodoState,
  ThreadTodosMcpResult,
  type ThreadTodosMcpInput,
  type ThreadTodoStepInput,
} from "@t3tools/contracts";
import * as Config from "effect/Config";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { Argument, Command, Flag } from "effect/cli";

import { projectLocationFlags } from "./config.ts";
import {
  decodeThreadId,
  jsonFlag,
  printJson,
  reportThreadErrors,
  ThreadUsageError,
  withThreadTools,
} from "./thread.ts";

const TODOS_OFF = "Thread todos is off. Turn it on in Settings → Labs → Thread todos.";

const MARK: Record<ThreadTodoState, string> = { todo: "[ ]", active: "[>]", done: "[x]" };

const threadFlag = Flag.String("thread").pipe(
  Flag.withDescription("Thread id. Defaults to $T3CODE_THREAD_ID, the thread an agent runs in."),
  Flag.withFallbackConfig(Config.String("T3CODE_THREAD_ID")),
);

const decodeState = Schema.decodeUnknownEffect(ThreadTodoState);

/** `id:label` names a step's id, as `/todos` does; a bare label gets 1, 2, 3. */
const parseStepArgument = (value: string): ThreadTodoStepInput => {
  const match = /^([A-Za-z0-9_.-]{1,64}):(.+)$/.exec(value);
  return match === null ? { text: value.trim() } : { id: match[1]!, text: match[2]!.trim() };
};

const printList = Effect.fn("cli.todos.print")(function* (result: ThreadTodosMcpResult) {
  if (result.list === null) return yield* Console.log("No todos.");
  const { list } = result;
  yield* Console.log(`${list.title ?? "Todos"}  ${list.done}/${list.total}`);
  for (const step of list.steps) {
    yield* Console.log(`${MARK[step.state]} ${step.id}  ${step.text}`);
  }
});

const runTodos = Effect.fn("cli.todos.run")(function* (
  flags: { readonly thread: string; readonly json: boolean } & Parameters<
    typeof withThreadTools
  >[0],
  input: Omit<ThreadTodosMcpInput, "threadId">,
) {
  const threadId = yield* decodeThreadId(flags.thread);
  yield* withThreadTools(flags, (tools) =>
    tools.call("t3_thread_todos", { ...input, threadId }, ThreadTodosMcpResult).pipe(
      // The server hides the tool while the beta is off, so the call reads as a missing tool.
      Effect.catchIf(
        (error) =>
          error._tag === "ThreadServerUnreachableError" &&
          String(error.cause).includes("'t3_thread_todos' not found"),
        () => Effect.fail(new ThreadUsageError({ detail: TODOS_OFF })),
      ),
      Effect.flatMap((result) => (flags.json ? printJson(result) : printList(result))),
    ),
  );
});

const todosNewCommand = Command.make("new", {
  ...projectLocationFlags,
  thread: threadFlag,
  json: jsonFlag,
  title: Argument.String("title").pipe(Argument.withDescription("The list's title.")),
  steps: Argument.String("step").pipe(
    Argument.withDescription("A step, as `label` or `id:label`. The first one starts active."),
    Argument.variadic({ min: 1 }),
  ),
}).pipe(
  Command.withDescription("Replace the thread's todo list."),
  Command.withHandler((flags) =>
    runTodos(flags, {
      action: "new",
      title: flags.title,
      steps: flags.steps.map((step, index) => ({
        ...parseStepArgument(step),
        state: index === 0 ? "active" : "todo",
      })),
    }).pipe(reportThreadErrors),
  ),
);

const todosStepCommand = Command.make("step", {
  ...projectLocationFlags,
  thread: threadFlag,
  json: jsonFlag,
  id: Argument.String("id").pipe(Argument.withDescription("The step's id.")),
  state: Argument.String("state").pipe(Argument.withDescription("todo, active, or done.")),
}).pipe(
  Command.withDescription("Set one step to todo, active, or done."),
  Command.withHandler((flags) =>
    decodeState(flags.state).pipe(
      Effect.mapError(
        () => new ThreadUsageError({ detail: `'${flags.state}' is not todo, active, or done.` }),
      ),
      Effect.flatMap((state) => runTodos(flags, { action: "step", stepId: flags.id, state })),
      reportThreadErrors,
    ),
  ),
);

const todosShowCommand = Command.make("show", {
  ...projectLocationFlags,
  thread: threadFlag,
  json: jsonFlag,
}).pipe(
  Command.withDescription("Print the thread's todo list."),
  Command.withHandler((flags) => runTodos(flags, { action: "show" }).pipe(reportThreadErrors)),
);

const todosClearCommand = Command.make("clear", {
  ...projectLocationFlags,
  thread: threadFlag,
  json: jsonFlag,
}).pipe(
  Command.withDescription("Remove the list written here. The agent's own list shows again."),
  Command.withHandler((flags) => runTodos(flags, { action: "clear" }).pipe(reportThreadErrors)),
);

export const todosCommand = Command.make("todos").pipe(
  Command.withDescription(
    "Write a thread's todo list, shown in its thread details. Needs Settings → Labs → Thread todos.",
  ),
  Command.withSubcommands([todosNewCommand, todosStepCommand, todosShowCommand, todosClearCommand]),
);

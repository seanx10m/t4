import type { EnvironmentId, ThreadId, ThreadTodoList } from "@t3tools/contracts";
import { CheckIcon } from "lucide-react";
import { useGT } from "gt-react";
import { useState } from "react";

import { cn } from "../../lib/utils";
import { ThreadDetailsSection } from "./ThreadDetailsSection";
import { THREAD_DETAILS_PANEL_ROW_CONTENT_CLASS } from "./threadDetailsPanelStyles";
import { todoProgress, useThreadTodoList } from "./useThreadTodoList";

type Step = ThreadTodoList["steps"][number];

/** Steps whose status moved since the last list, so only a real change pops. */
function useChangedStepIds(steps: ReadonlyArray<Step>) {
  const [seen, setSeen] = useState({ steps, changed: new Set<string>() });
  if (seen.steps !== steps) {
    const before = new Map(seen.steps.map((step) => [step.id, step.status]));
    const changed = new Set(
      steps.filter((step) => before.get(step.id) !== step.status).map((step) => step.id),
    );
    setSeen({ steps, changed });
    return changed;
  }
  return seen.changed;
}

function StepMark({ step, changed }: { step: Step; changed: boolean }) {
  if (step.status === "completed") {
    return (
      <span
        className={cn(
          "flex size-4 shrink-0 items-center justify-center rounded-full bg-success/15 text-success-foreground",
          changed && "motion-safe:animate-todo-check-pop",
        )}
      >
        <CheckIcon className="size-3" strokeWidth={3} aria-hidden />
      </span>
    );
  }
  if (step.status === "running") {
    return (
      <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden>
        <span className="size-2 rounded-full bg-info ring-2 ring-info/25 motion-safe:animate-status-pulse" />
      </span>
    );
  }
  return (
    <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden>
      <span className="size-2.5 rounded-full border border-muted-foreground/45" />
    </span>
  );
}

export function ThreadTodosPanel(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
}) {
  const list = useThreadTodoList({ environmentId: props.environmentId, threadId: props.threadId });
  if (list === null) return null;
  return <ThreadTodosSection list={list} />;
}

function ThreadTodosSection({ list }: { list: ThreadTodoList }) {
  const gt = useGT();
  const changed = useChangedStepIds(list.steps);
  const { done, total } = todoProgress(list);
  const title = list.explanation?.trim() || gt("Todos");
  return (
    <ThreadDetailsSection
      headingId="thread-details-todos-heading"
      title={title}
      data-thread-todos-panel
      actions={
        <span className="text-2xs font-medium tabular-nums text-muted-foreground">
          {done}/{total}
        </span>
      }
    >
      <div>
        <div
          className="mx-2.5 mb-1.5 h-1 overflow-hidden rounded-full bg-foreground/[0.07]"
          role="progressbar"
          aria-label={gt("{title} progress", { title })}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
        >
          <div
            className="h-full rounded-full bg-success transition-[width] duration-500 ease-out motion-reduce:transition-none"
            style={{ width: `${total === 0 ? 0 : (done / total) * 100}%` }}
          />
        </div>
        <ol className="m-0 max-h-[15rem] list-none overflow-y-auto p-0">
          {list.steps.map((step) => (
            <li
              key={step.id}
              className={cn(
                "flex min-h-7 items-center rounded-lg py-1",
                THREAD_DETAILS_PANEL_ROW_CONTENT_CLASS,
              )}
              aria-current={step.status === "running" ? "step" : undefined}
            >
              {/* Keyed by status so the pop plays once, when the step lands. */}
              <StepMark key={step.status} step={step} changed={changed.has(step.id)} />
              <span
                className={cn(
                  "line-clamp-2 min-w-0 flex-1 text-sm",
                  step.status === "running"
                    ? "font-medium text-foreground"
                    : step.status === "completed"
                      ? "text-muted-foreground"
                      : "text-foreground/80",
                )}
              >
                {step.text}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </ThreadDetailsSection>
  );
}

import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, MessageId, ThreadId } from "@t3tools/contracts";
import { useState } from "react";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import "~/index.css";
import type { ReviewCommentContext } from "~/reviewCommentContext";
import { render } from "../../../test/render";
import { AssistantSelectionToolbar } from "./AssistantSelectionToolbar";

const settings = vi.hoisted(() => ({ markdownCommentsEnabled: true }));
vi.mock(import("~/hooks/useSettings"), async (original) => {
  const actual = await original();
  type Settings = ReturnType<typeof actual.getClientSettings>;
  function useClientSettings<T = Settings>(select?: (settings: Settings) => T): T {
    const current = { ...actual.getClientSettings(), ...settings };
    return select ? select(current) : (current as T);
  }
  return { ...actual, useClientSettings };
});

function setup(markdownCommentsEnabled: boolean) {
  settings.markdownCommentsEnabled = markdownCommentsEnabled;
}

const environmentId = EnvironmentId.make("environment");
const threadId = ThreadId.make("thread");
const messageId = MessageId.make("response");
const RESPONSE = ["Plan the work first.", "", "- split the change", "- ship it behind a flag"].join(
  "\n",
);

function Harness(props: {
  readonly onComment?: ((comment: ReviewCommentContext) => void) | undefined;
}) {
  const [viewport, setViewport] = useState<HTMLElement | null>(null);
  return (
    <div ref={setViewport} data-assistant-citation-viewport="" className="p-8">
      <div
        data-assistant-citation-source={messageId}
        data-assistant-citation-environment={environmentId}
        data-assistant-citation-thread={threadId}
      >
        <p>Plan the work first.</p>
        <ul>
          <li>split the change</li>
          <li>ship it behind a flag</li>
        </ul>
      </div>
      <AssistantSelectionToolbar
        viewport={viewport}
        threadRef={scopeThreadRef(environmentId, threadId)}
        onCite={() => true}
        {...(props.onComment
          ? { onComment: props.onComment, getResponseText: () => RESPONSE }
          : {})}
      />
    </div>
  );
}

it("comments on selected response text and hands the comment to the composer", async () => {
  setup(true);
  const comments: ReviewCommentContext[] = [];
  await using screen = await render(<Harness onComment={(comment) => comments.push(comment)} />);

  await userEvent.tripleClick(screen.getByText("split the change"));
  await page.getByRole("button", { name: "Comment" }).click();
  await userEvent.type(page.getByRole("textbox", { name: "Comment" }), "merge these");
  await page.getByRole("button", { name: "Add to composer" }).click();

  expect(comments).toHaveLength(1);
  expect(comments[0]).toMatchObject({
    sectionId: "response",
    sectionTitle: "Response comment",
    filePath: "“split the change”",
    rangeLabel: "L3",
    diff: "- split the change",
    fenceLanguage: "md",
    text: "> split the change\n\nmerge these",
  });
  await expect.element(page.getByRole("textbox", { name: "Comment" })).not.toBeInTheDocument();
});

it("offers only Cite while the Labs setting is off or the thread takes no comments", async () => {
  setup(false);
  {
    await using screen = await render(<Harness onComment={() => {}} />);
    await userEvent.tripleClick(screen.getByText("split the change"));
    await expect
      .element(page.getByRole("button", { name: "Cite selection in composer" }))
      .toBeVisible();
    await expect.element(page.getByRole("button", { name: "Comment" })).not.toBeInTheDocument();
  }

  setup(true);
  await using screen = await render(<Harness />);
  await userEvent.tripleClick(screen.getByText("ship it behind a flag"));
  await expect
    .element(page.getByRole("button", { name: "Cite selection in composer" }))
    .toBeVisible();
  await expect.element(page.getByRole("button", { name: "Comment" })).not.toBeInTheDocument();
});

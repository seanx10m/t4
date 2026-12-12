import { assert, describe, it } from "@effect/vitest";
import * as Schema from "effect/Schema";

import { ThreadMetadataMcpUpdateInput } from "./threadMetadataMcp.ts";

const decodeUpdate = Schema.decodeUnknownSync(ThreadMetadataMcpUpdateInput);

describe("ThreadMetadataMcpUpdateInput", () => {
  it("rejects malformed client request ids without normalizing valid keys", () => {
    const validKey = "metadata-\ud83d\ude80-1";
    assert.equal(
      decodeUpdate({ action: "regenerate_title", clientRequestId: validKey }).clientRequestId,
      validKey,
    );
    assert.throws(() =>
      decodeUpdate({ action: "regenerate_title", clientRequestId: "metadata-\ud800" }),
    );
    assert.throws(() =>
      decodeUpdate({ action: "regenerate_title", clientRequestId: "metadata-\udc00" }),
    );
  });
});

describe("ThreadMetadataMcpUpdateInput tags", () => {
  it("takes a tag only with add_tag or remove_tag, trimmed", () => {
    assert.equal(decodeUpdate({ action: "add_tag", tag: "  firstmate " }).tag, "firstmate");
    assert.equal(decodeUpdate({ action: "remove_tag", tag: "loop" }).tag, "loop");
    assert.throws(() => decodeUpdate({ action: "add_tag" }));
    assert.throws(() => decodeUpdate({ action: "remove_tag", tag: "  " }));
    assert.throws(() => decodeUpdate({ action: "rename", title: "New", tag: "design" }));
    assert.throws(() => decodeUpdate({ action: "regenerate_title", tag: "design" }));
    assert.throws(() => decodeUpdate({ action: "add_tag", tag: "two\nlines" }));
    assert.throws(() => decodeUpdate({ action: "add_tag", tag: "x".repeat(65) }));
  });
});

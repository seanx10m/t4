import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

/** P0 is the most urgent. Unset threads carry no priority. */
export const ThreadPriority = Schema.Literals([0, 1, 2, 3]);
export type ThreadPriority = typeof ThreadPriority.Type;

/** Priorities read back from storage or a peer. Lenient so a later level never fails a whole thread. */
export const StoredThreadPriority = Schema.NullOr(ThreadPriority).pipe(
  Schema.catchDecoding(() => Effect.succeedSome(null)),
);

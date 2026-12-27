// Minimal checks for the pure sync merge rules. Run: npm run check:sync
// (Node >= 22.18 strips the TypeScript types natively.)
import assert from "node:assert/strict";
import {
  applyRemote,
  clearPushed,
  markChanged,
  markDeleted,
  matchByName,
  nextCursor,
  pushQueue,
} from "../src/services/syncMerge.ts";

const fromRemote = ({ deleted_at: _d, ...row }) => row;
const remote = (id, text, deleted_at = null, updated_at = "2026-01-01T00:00:00.000001+00:00") => ({
  id, text, updated_at, deleted_at,
});
const a = { id: "a", text: "local a" };
const b = { id: "b", text: "local b" };

// Remote delete removes a clean local row.
assert.deepEqual(applyRemote([a, b], {}, [remote("a", "x", "2026-01-01T00:00:00Z")], fromRemote), [b]);

// Remote update overwrites a clean local row (in place) and adds new rows.
assert.deepEqual(
  applyRemote([a, b], {}, [remote("a", "remote a"), remote("c", "remote c")], fromRemote).map((r) => r.text),
  ["remote a", "local b", "remote c"]
);

// Dirty local rows survive remote updates and deletes.
const pending = markChanged({}, ["a"], "t1");
assert.deepEqual(applyRemote([a], pending, [remote("a", "remote a")], fromRemote), [a]);
assert.deepEqual(applyRemote([a], pending, [remote("a", "x", "2026-01-01T00:00:00Z")], fromRemote), [a]);
// A locally deleted row is not resurrected by a stale remote copy.
assert.deepEqual(applyRemote([], markDeleted({}, b, "t1"), [remote("b", "remote b")], fromRemote), []);

// Re-applying the same page is idempotent.
const page = [remote("a", "remote a"), remote("b", "x", "2026-01-01T00:00:00Z"), remote("c", "remote c")];
const once = applyRemote([a, b], {}, page, fromRemote);
assert.deepEqual(applyRemote(once, {}, page, fromRemote), once);

// Push queue includes tombstones; clearPushed keeps rows edited after the snapshot.
const snap = markDeleted(markChanged({}, ["a"], "t1"), b, "t1");
assert.deepEqual(pushQueue([a], snap), [{ row: a, deletedAt: null }, { row: b, deletedAt: "t1" }]);
const editedDuringPush = markChanged(snap, ["a"], "t2");
assert.deepEqual(Object.keys(clearPushed(editedDuringPush, snap)), ["a"]);

// Cursor is the exact server string of the last row.
assert.equal(nextCursor(page, undefined), page[2].updated_at);
assert.equal(nextCursor([], "keep"), "keep");

// First sync: local workspaces adopt same-named live remote ids (trimmed, case-insensitive),
// each remote row at most once; deleted remote rows and already-synced rows don't match.
const ws = (id, name, deleted_at = null) => ({ id, name, updated_at: "t", deleted_at });
assert.deepEqual(
  matchByName(
    [
      { id: "l1", name: " Work " },
      { id: "l2", name: "work" },
      { id: "l3", name: "Study" },
      { id: "r1", name: "Work" },
    ],
    [ws("r1", "WORK"), ws("r2", "Study", "2026-01-01T00:00:00Z")]
  ),
  { l1: "r1" }
);

console.log("sync merge checks passed");

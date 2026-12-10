import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkedStorageKey, checkedTally, experienceMarkId, readCheckedMarks, toggleCheckedMark } from "./checkedMarks";

describe("review checked marks", () => {
  it("are stored per revision and pruned to the draft's experiences", () => {
    assert.equal(checkedStorageKey("r1"), "review.checked.r1");
    assert.deepEqual([...readCheckedMarks('["a","gone","b"]', ["a", "b", "c"])], ["a", "b"]);
    assert.deepEqual([...readCheckedMarks("not json", ["a"])], []);
    assert.deepEqual([...readCheckedMarks('{"a":1}', ["a"])], []);
    assert.deepEqual([...readCheckedMarks(null, ["a"])], []);
  });

  it("toggle and tally without touching anything else", () => {
    const marks = toggleCheckedMark(toggleCheckedMark(new Set(), "a"), "b");
    assert.deepEqual(checkedTally(marks, ["a", "b", "c", "d", "e", "f", "g", "h"]), { checked: 2, total: 8 });
    assert.deepEqual([...toggleCheckedMark(marks, "a")], ["b"]);
    assert.equal(experienceMarkId({ logical_id: null }, 3), "#3");
    assert.equal(experienceMarkId({ logical_id: "atlas" }, 3), "atlas");
  });
});

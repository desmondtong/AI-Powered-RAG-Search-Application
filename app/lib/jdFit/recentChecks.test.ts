import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validResponseFixture } from "./contracts.test";
import {
  RECENT_CHECKS_KEY,
  RECENT_CHECKS_MAX,
  addRecentCheck,
  checkTitle,
  clearRecentChecks,
  findCheckOfInterview,
  findRecentCheck,
  linkInterview,
  readRecentChecks,
  removeRecentCheck,
  restoreRecentCheck,
  type CheckStorage,
  type RecentCheck,
} from "./recentChecks";

function memory(limit = Infinity): CheckStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      if (value.length > limit) throw new Error("QuotaExceededError");
      data.set(key, value);
    },
  };
}

function check(id: string): RecentCheck {
  return { id, createdAt: `2026-12-0${id.length}T00:00:00.000Z`, title: `JD ${id}`, jdText: `JD ${id}`, report: validResponseFixture() };
}

describe("recent fit checks", () => {
  it("keeps the newest first, replaces a check with the same id and caps the list", () => {
    const storage = memory();
    for (let index = 0; index < RECENT_CHECKS_MAX + 3; index++) addRecentCheck(storage, check(`c${index}`));
    const list = readRecentChecks(storage);
    assert.equal(list.length, RECENT_CHECKS_MAX);
    assert.equal(list[0].id, `c${RECENT_CHECKS_MAX + 2}`);
    addRecentCheck(storage, check("c5"));
    assert.equal(readRecentChecks(storage)[0].id, "c5");
    assert.equal(readRecentChecks(storage).filter((entry) => entry.id === "c5").length, 1);
  });

  it("removes one, clears all and finds by id", () => {
    const storage = memory();
    addRecentCheck(storage, check("a"));
    addRecentCheck(storage, check("b"));
    assert.deepEqual(removeRecentCheck(storage, "a").map((entry) => entry.id), ["b"]);
    assert.equal(findRecentCheck(storage, "b")?.id, "b");
    assert.equal(findRecentCheck(storage, "a"), null);
    assert.deepEqual(clearRecentChecks(storage), []);
  });

  it("restores a removed check at its old index for Undo (F8)", () => {
    const storage = memory();
    for (const id of ["c", "b", "a"]) addRecentCheck(storage, check(id));
    const removed = readRecentChecks(storage)[1];
    removeRecentCheck(storage, removed.id);
    assert.deepEqual(restoreRecentCheck(storage, removed, 1).map((entry) => entry.id), ["a", "b", "c"]);
    assert.deepEqual(restoreRecentCheck(storage, removed, 99).map((entry) => entry.id), ["a", "c", "b"], "no duplicate, index clamped");
  });

  it("survives a full quota by dropping the oldest, and never throws", () => {
    const one = JSON.stringify([check("a")]).length;
    const storage = memory(one * 2.5);
    for (const id of ["a", "b", "c", "d"]) addRecentCheck(storage, check(id));
    const list = readRecentChecks(storage);
    assert.ok(list.length >= 1 && list.length <= 2, `${list.length} kept`);
    assert.equal(list[0].id, "d", "the newest survives");
    const full = memory(0);
    assert.doesNotThrow(() => addRecentCheck(full, check("x")));
    assert.deepEqual(readRecentChecks(full), []);
    assert.deepEqual(readRecentChecks(null), []);
  });

  it("ignores unreadable or invalid stored data", () => {
    const storage = memory();
    storage.data.set(RECENT_CHECKS_KEY, "{not json");
    assert.deepEqual(readRecentChecks(storage), []);
    storage.data.set(RECENT_CHECKS_KEY, JSON.stringify([{ id: "x" }, check("ok")]));
    assert.deepEqual(readRecentChecks(storage).map((entry) => entry.id), ["ok"]);
  });

  it("opens a report stored before linked conditions existed", () => {
    const storage = memory();
    const stored = JSON.parse(JSON.stringify(check("old"))) as RecentCheck;
    for (const requirement of stored.report.requirements) delete (requirement as Partial<typeof requirement>).linked_conditions;
    storage.data.set(RECENT_CHECKS_KEY, JSON.stringify([stored]));
    const [read] = readRecentChecks(storage);
    assert.equal(read.id, "old");
    assert.ok(read.report.requirements.every((requirement) => requirement.linked_conditions === false));
  });

  it("titles a check from the JD's first line", () => {
    assert.equal(checkTitle("\n  Senior Platform Engineer \nWe build…"), "Senior Platform Engineer");
    assert.equal(checkTitle("x".repeat(100)).length, 80);
    assert.equal(checkTitle("   "), "Job description");
  });

  it("finds the check an interview was started from, while this browser holds it", () => {
    const storage = memory();
    addRecentCheck(storage, check("a"));
    addRecentCheck(storage, check("b"));
    linkInterview(storage, "a", "first");
    linkInterview(storage, "a", "second");
    linkInterview(storage, "gone", "third");
    linkInterview(storage, null, "fourth");
    assert.equal(findCheckOfInterview(storage, "first")?.id, "a");
    assert.equal(findCheckOfInterview(storage, "second")?.id, "a");
    assert.equal(findCheckOfInterview(storage, "third"), null);
    removeRecentCheck(storage, "a");
    assert.equal(findCheckOfInterview(storage, "first"), null);
  });
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { assessmentBackup, clearAssessmentBackups, removeAssessmentBackup } from "../src/coding/assessmentBackup.js";
import { answersFor, draftQueue } from "../src/coding/assessment.js";

const answer = value => [{ language: "javascript", javascript: value, flagged: true }];
const attempt = { id: "test", state: "active", revision: 4, answers: answer("original") };
function tab() {
  const items = new Map();
  return { sessionStorage: {
    get length() { return items.size; },
    key: i => [...items.keys()][i],
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: key => items.delete(key),
  } };
}

test("refreshing with oversized code restores the last valid version and other unsent changes", () => {
  const browser = tab();
  const initial = { ...attempt, answers: [...attempt.answers, ...answer("other")] };
  const getBackup = () => assessmentBackup("owner", initial, browser);
  const queue = draftQueue(initial, assert.fail, getBackup());
  const tooLong = answer("x".repeat(12001));
  assert.equal(queue.edit([...tooLong, ...answer("other")]), false);
  assert.equal(queue.dirty(), false);
  assert.equal(queue.edit([...tooLong, ...answer("edited")]), true);
  assert.deepEqual(getBackup().restored, [...answer("original"), ...answer("edited")]);
});

test("unsent code, languages and flags survive a refresh before the first network call", async () => {
  const browser = tab();
  const getBackup = () => assessmentBackup("owner", attempt, browser);
  const drafts = answersFor([{ ...answer("first")[0], python: "second", language: "python",
    input: "private", expected: "example" }], [{}]);
  const queue = draftQueue(attempt, assert.fail, getBackup());
  queue.edit(drafts);
  assert.equal(queue.backedUp(), true);
  const recovered = getBackup();
  assert.deepEqual(recovered.restored, [{ ...answer("first")[0], language: "python", python: "second" }]);
  const fresh = draftQueue(attempt, async body => {
    assert.deepEqual(body, { revision: 4, answers: drafts });
    return { revision: 5 };
  }, recovered);
  await fresh.flush();
  assert.equal(fresh.dirty(), false);
  assert.equal(browser.sessionStorage.length, 0);
});

test("a lost confirmation restores only edits newer than the accepted request", async () => {
  const browser = tab();
  const queue = draftQueue(attempt, async () => { throw new Error("lost response"); },
    assessmentBackup("owner", attempt, browser));
  queue.edit(answer("accepted"));
  await assert.rejects(queue.flush(), /lost response/);
  const server = { ...attempt, revision: 5, answers: answer("accepted") };
  assert.equal(assessmentBackup("owner", server, browser).restored, null);
  queue.edit(answer("latest"));
  const backup = assessmentBackup("owner", server, browser);
  assert.deepEqual(backup.restored, answer("latest"));
  const calls = [];
  const fresh = draftQueue(server, async body => {
    calls.push(body);
    return { revision: 6 };
  }, backup);
  await fresh.flush();
  assert.deepEqual(calls, [{ revision: 5, answers: answer("latest") }]);
  assert.equal(browser.sessionStorage.length, 0);
});

test("another tab's revision and locked or graded attempts never receive restored edits", () => {
  const browser = tab();
  assessmentBackup("owner", attempt, browser).write({ revision: 4, answers: answer("local") });
  for (const change of [{ revision: 5 }, { state: "locked" }, { state: "graded" }]) {
    const backup = assessmentBackup("owner", { ...attempt, ...change }, browser);
    assert.equal(backup.restored, null);
    assert.deepEqual(backup.unsynced, answer("local"));
  }
  assert.equal(assessmentBackup("other", attempt, browser).restored, null);
  assert.equal(assessmentBackup("owner", { ...attempt, id: "other" }, browser).restored, null);
});

test("deleting an attempt clears only its own backup and late saves cannot recreate it", () => {
  const browser = tab();
  const second = { ...attempt, id: "second" };
  const old = assessmentBackup("owner", attempt, browser);
  const snapshot = { revision: 4, answers: answer("local") };
  old.write(snapshot);
  assessmentBackup("owner", second, browser).write(snapshot);
  assessmentBackup("other", attempt, browser).write(snapshot);
  removeAssessmentBackup("owner", attempt.id, browser);
  assert.equal(old.write(snapshot), false);
  assert.equal(assessmentBackup("owner", attempt, browser).restored, null);
  assert.deepEqual(assessmentBackup("owner", second, browser).restored, snapshot.answers);
  assert.deepEqual(assessmentBackup("other", attempt, browser).restored, snapshot.answers);
  assert.doesNotThrow(() => removeAssessmentBackup("owner", attempt.id, { get sessionStorage() { throw Error(); } }));
});

test("logout clears only this account and late saves cannot clear a newer backup", () => {
  const browser = tab();
  const old = assessmentBackup("owner", attempt, browser);
  old.write({ revision: 4, answers: answer("first") });
  assessmentBackup("owner", attempt, browser).write({ revision: 4, answers: answer("new") });
  assert.equal(old.clear(), false);
  assert.deepEqual(assessmentBackup("owner", attempt, browser).restored, answer("new"));
  assessmentBackup("other", attempt, browser).write({ revision: 4, answers: answer("other") });
  clearAssessmentBackups("owner", browser);
  assert.equal(browser.sessionStorage.length, 1);
  assert.equal(assessmentBackup("owner", attempt, browser).restored, null);
  assert.deepEqual(assessmentBackup("other", attempt, browser).restored, answer("other"));
});

test("storage failures never prevent saving to the server, and malformed copies are ignored", async () => {
  const browser = tab();
  for (const bad of ["invalid JSON", JSON.stringify({ revision: 4, answers: [{ language: "unknown" }] })]) {
    browser.sessionStorage.setItem("interviewiq:assessment:owner:test", bad);
    assert.equal(assessmentBackup("owner", attempt, browser).restored, null);
  }
  const blocked = { get sessionStorage() { throw new Error("disabled"); } };
  const queue = draftQueue(attempt, async () => ({ revision: 5 }), assessmentBackup("owner", attempt, blocked));
  queue.edit(answer("unsaved"));
  assert.equal(queue.backedUp(), false);
  await queue.flush();
  assert.equal(queue.dirty(), false);
});

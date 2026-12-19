import { test } from "node:test";
import assert from "node:assert/strict";
import { browserKey, clearDrafts, persistDraft, readDraft, writeDraft } from "../src/draftStorage.js";
import { settingsFor } from "../src/interviews.js";

function storage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
}

const draft = {
  interviewType: "DSA", interviewId: "i1", firstQuestion: "Find a duplicate.",
  answer: "I would use a set.", coding: { python: "def solve(x):\n    return None" },
};

test("adaptive drafts resume at the current level while a new round reuses only the starting settings", () => {
  const tab = { localStorage: storage(), sessionStorage: storage() };
  const setup = { interviewType: "DSA", role: "", experience: "Fresher", totalQuestions: 3,
    difficulty: "Medium", adaptive: true };
  const session = { ...draft, ...setup, currentDifficulty: "Hard", focus: "Hash maps",
    questionNumber: 2, conversation: [{ questionNumber: 1, difficulty: "Medium" }] };
  writeDraft("u1", session, null, tab);
  const restored = readDraft("u1", tab);
  assert.deepEqual(restored, session);
  assert.deepEqual(settingsFor(restored), setup);
  assert.equal(settingsFor({ ...restored, adaptive: false }).adaptive, undefined);
});

test("an existing tab draft stays private until explicitly saved in the browser", () => {
  const tab = { localStorage: storage(), sessionStorage: storage() };
  const other = { ...tab, sessionStorage: storage() };
  tab.sessionStorage.setItem("interviewiq:practice", JSON.stringify({ owner: "u1", session: draft }));
  assert.deepEqual(readDraft("u1", tab), draft);
  assert.equal(readDraft("u2", tab), null);
  assert.equal(readDraft("u1", other), null);

  const kept = { ...draft, keepOnDevice: true };
  assert.equal(writeDraft("u1", kept, draft, tab), "browser");
  assert.deepEqual(readDraft("u1", other), kept);
  assert.equal(readDraft("u2", other), null);
  assert.equal(writeDraft("u1", draft, kept, other), "tab");
  assert.equal(readDraft("u1", tab), null);
  assert.deepEqual(readDraft("u1", other), draft);
});

test("resume interviews and extracted PDF text stay in the current tab", () => {
  const tab = { localStorage: storage(), sessionStorage: storage() };
  for (const props of [{ interviewType: "Resume" }, { resumeText: "Private details" }]) {
    const session = { ...draft, ...props, keepOnDevice: true };
    assert.equal(writeDraft("u1", session, null, tab), "tab");
    assert.equal(tab.localStorage.getItem(browserKey("u1")), null);
    assert.equal(readDraft("u1", tab).answer, draft.answer);
  }
});

test("completion, replacement and logout clear the right saved interview", () => {
  const tab = { localStorage: storage(), sessionStorage: storage() };
  const kept = { ...draft, keepOnDevice: true, evaluationPending: true };
  writeDraft("u1", kept, null, tab);
  writeDraft("u2", kept, null, tab);
  writeDraft("u1", null, kept, tab);
  assert.equal(readDraft("u1", tab), null);
  assert.deepEqual(readDraft("u2", tab), kept);
  writeDraft("u1", kept, null, tab);
  writeDraft("u1", { ...draft, interviewId: "i2" }, kept, tab);
  assert.equal(tab.localStorage.getItem(browserKey("u1")), null);
  clearDrafts("u1", tab);
  assert.equal(readDraft("u1", tab), null);
  assert.deepEqual(readDraft("u2", tab), kept);
  clearDrafts("u2", tab);
  assert.equal(readDraft("u2", tab), null);
});

test("a second tab cannot overwrite a different saved interview", () => {
  const tab = { localStorage: storage(), sessionStorage: storage() };
  const kept = { ...draft, keepOnDevice: true };
  writeDraft("u1", kept, null, tab);
  const another = { ...kept, interviewId: "i2" };
  const second = { ...tab, sessionStorage: storage() };
  assert.equal(persistDraft("u1", another, null, second).storage, "conflict");
  assert.equal(readDraft("u1", second).interviewId, "i2");
  assert.deepEqual(readDraft("u1", tab), kept);
});

test("a full browser store falls back to a recoverable tab copy", () => {
  const tab = { localStorage: storage(), sessionStorage: storage() };
  tab.localStorage.setItem = () => { throw new Error("Storage quota exceeded"); };
  const saved = persistDraft("u1", { ...draft, keepOnDevice: true }, draft, tab);
  assert.equal(saved.storage, "tabFallback");
  assert.equal(saved.draft.keepOnDevice, false);
  assert.deepEqual(readDraft("u1", tab), saved.draft);
});

test("invalid records and unavailable storage do not prevent practice", () => {
  const tab = { localStorage: storage(), sessionStorage: storage() };
  tab.sessionStorage.setItem("interviewiq:practice", "broken");
  assert.equal(readDraft("u1", tab), null);
  assert.equal(readDraft("u1", {}), null);
  assert.equal(writeDraft("u1", draft, null, {}), "memory");
  assert.doesNotThrow(() => clearDrafts("u1", {}));
});

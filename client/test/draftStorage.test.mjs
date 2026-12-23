import { test } from "node:test";
import assert from "node:assert/strict";
import { browserKey, clearDrafts, persistDraft, readDraft, writeDraft } from "../src/draftStorage.js";
import { requestFeedback, settingsFor } from "../src/interviews.js";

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

test("conflicting feedback keeps this tab's answers and uses a stable ID only on explicit retry", async () => {
  const tab = { localStorage: storage(), sessionStorage: storage() };
  const session = { ...draft, evaluationPending: true, interviewType: "Resume", resumeText: "Private details",
    conversation: [{ question: "Describe your role.", answer: "I built the editor." }] };
  const separateReportId = "12345678901234567890abcd";
  const signal = new AbortController().signal;
  const attempts = [];
  const api = { async post(path, body) {
    assert.equal(path, "/interview/evaluate");
    assert.deepEqual(body.conversation, session.conversation);
    assert.equal(body.resumeText, undefined);
    attempts.push(body.interviewId);
    if (attempts.length === 1) {
      throw Object.assign(new Error("Conflict"), { response: { status: 409,
        data: { code: "INTERVIEW_ANSWERS_CONFLICT", separateReportId } } });
    }
    if (attempts.length === 2) throw new Error("Connection lost");
    return { data: { result: { overallScore: 84 } } };
  } };
  const { pending, report } = await requestFeedback(api, session, signal);
  assert.equal(report, undefined);
  assert.deepEqual(attempts, [draft.interviewId]);
  assert.deepEqual(pending, { ...session, separateReportId });
  persistDraft("u1", pending, session, tab);
  await assert.rejects(requestFeedback(api, readDraft("u1", tab), signal), /Connection lost/);
  const retry = await requestFeedback(api, readDraft("u1", tab), signal);
  assert.deepEqual(attempts, [draft.interviewId, separateReportId, separateReportId]);
  assert.equal(retry.report._id, separateReportId);
  assert.equal(retry.report.overallScore, 84);
  assert.deepEqual(retry.report.conversation, session.conversation);
  assert.equal(retry.report.resumeText, undefined);
});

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

test("finishing a private draft reveals the other interview kept in the browser without a reload", () => {
  const tab = { localStorage: storage(), sessionStorage: storage() };
  const other = { ...tab, sessionStorage: storage() };
  const kept = { ...draft, keepOnDevice: true };
  const privateDraft = { ...draft, interviewType: "Resume", interviewId: "private", resumeText: "Local only" };
  persistDraft("u1", privateDraft, null, tab);
  persistDraft("u1", kept, null, other);
  assert.deepEqual(readDraft("u1", tab), privateDraft);
  assert.deepEqual(persistDraft("u1", null, privateDraft, tab), { draft: kept, storage: "browser" });
  assert.deepEqual(readDraft("u1", tab), kept);
  assert.equal(persistDraft("u1", null, kept, tab).draft, null);
  assert.equal(readDraft("u1", other), null);
});

test("invalid records and unavailable storage do not prevent practice", () => {
  const tab = { localStorage: storage(), sessionStorage: storage() };
  tab.sessionStorage.setItem("interviewiq:practice", "broken");
  assert.equal(readDraft("u1", tab), null);
  assert.equal(readDraft("u1", {}), null);
  assert.equal(writeDraft("u1", draft, null, {}), "memory");
  assert.doesNotThrow(() => clearDrafts("u1", {}));
});

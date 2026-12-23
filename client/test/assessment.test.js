import test from "node:test";
import assert from "node:assert/strict";
import { answersFor, attempted, clockText, draftQueue, lengthError, runAssessment } from "../src/coding/assessment.js";
import { starter } from "../src/coding/solution.js";
import { afterSignIn } from "../src/session.js";

const problem = { parameter: "items", cases: [{ input: [1], expected: 1 }, { input: [2], expected: 2 }] };
const draft = { language: "javascript", javascript: "function solve(items){return items.length}", flagged: true };

test("clock supports long rounds, the final minute and automatic submission at zero", () => {
  assert.deepEqual([5400, 3599, 60, 9, 0].map(clockText), ["90:00", "59:59", "01:00", "00:09", "00:00"]);
});

test("assessment links survive sign-in and length errors locate inactive language drafts", () => {
  const link = "/assessments/123?problem=2";
  assert.equal(afterSignIn(link), link);
  assert.equal(afterSignIn("//assessments/123"), "/dashboard");
  assert.equal(lengthError([draft]), "");
  assert.match(lengthError([draft, { ...draft, java: "x".repeat(12001) }]), /Java solution for problem 2/);
});

test("only code, language and flags are saved, with blank and restored solutions unanswered", () => {
  const [saved] = answersFor([{ ...draft, language: "java", java: starter("java", problem), input: "local", expected: "test" }], [problem]);
  assert.deepEqual(saved, { ...draft, language: "java" });
  assert.equal(attempted(saved), false);
  assert.equal(attempted({ ...saved, java: "   " }), false);
  assert.equal(attempted(draft), true);
});

test("an oversized solution does not prevent saving other problems, flags and languages", async () => {
  const writes = [];
  const q = draftQueue({ answers: [draft, draft], revision: 4 }, async body => {
    writes.push(body);
    return { revision: body.revision + 1 };
  });
  const oversized = "x".repeat(12001);
  const valid = { ...draft, javascript: "function solve() {return 2}" };
  q.edit([valid, draft]);
  const invalid = { ...valid, javascript: oversized, language: "python", python: "def solve(x): return 3", flagged: false };
  const next = { ...draft, javascript: "function solve() {return 4}" };
  q.edit([invalid, { ...next, java: oversized }]);
  await q.flush();
  assert.deepEqual(writes, [{ revision: 4, answers: [{ ...invalid, javascript: valid.javascript }, next] }]);
  assert.equal(invalid.javascript, oversized);
  const fixed = { ...invalid, javascript: "x".repeat(12000) };
  q.edit([fixed, next]);
  assert.deepEqual((await q.submission()).body, { revision: 5, answers: [fixed, next] });
});

test("concurrent autosaves coalesce without losing edits on submission", async () => {
  const requests = [];
  const q = draftQueue({ answers: [], revision: 5 }, async body => {
    requests.push(body);
    return { revision: body.revision + 1 };
  });
  q.edit(["first"]);
  const saving = q.flush();
  q.edit(["middle"]);
  q.edit(["last"]);
  const { body } = await q.submission();
  await saving;
  assert.deepEqual(requests, [{ answers: ["first"], revision: 5 }, { answers: ["last"], revision: 6 }]);
  assert.deepEqual(body, { answers: ["last"], revision: 7 });
  assert.equal(q.dirty(), false);
});

test("lost save responses are retried in order and a server lock stops later writes", async () => {
  const requests = [];
  const q = draftQueue({ answers: [], revision: 0 }, async body => {
    requests.push(body);
    if (requests.length === 1) throw new Error("offline");
    return { state: "locked", revision: 1 };
  });
  q.edit(["first"]);
  await assert.rejects(q.flush(), /offline/);
  q.edit(["late"]);
  const { locked } = await q.submission();
  assert.equal(locked.state, "locked");
  assert.deepEqual(requests[0], requests[1]);
  assert.equal(requests.length, 2);
  assert.equal(q.dirty(), false);
});

test("grading uses selected solutions, skips blanks and sends only outputs in test order", async () => {
  const checks = { ...problem, inputs: [[3], [4]] };
  const attempt = { problems: [checks, checks, checks], answers: [draft, { language: "python" }, { language: "java", java: "bad" }] };
  const visited = [];
  const results = await runAssessment(attempt, new AbortController().signal, i => visited.push(i), async (lang, code, cases) => {
    if (lang === "java") throw Object.assign(new Error("compiler"), { solutionFailure: true });
    assert.equal(code, draft.javascript);
    assert.deepEqual(cases, [1, 2, 3, 4].map(n => ({ input: [n] })));
    return [{ output: "0", logs: "private" }, { error: "test" }, { output: "[3]" }, { output: '"ok"' }];
  });
  assert.deepEqual(visited, [0, 2]);
  assert.deepEqual(results, [[0, null, [3], "ok"], null, null]);
  await assert.rejects(runAssessment(attempt, new AbortController().signal, () => {}, () => {
    throw new Error("offline");
  }), /offline/);
});

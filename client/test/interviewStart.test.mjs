import test from "node:test";
import assert from "node:assert/strict";
import { requestError, serviceUnavailable } from "../src/config.js";
import { builtInInterview, exampleForQuestion, nextBuiltInQuestion } from "../src/coding/interviewQuestions.js";
import { customCase } from "../src/coding/solution.js";

test("each built-in question has an editable JSON example that survives reloading", () => {
  for (const difficulty of ["Easy", "Medium", "Hard"]) {
    const { builtInQuestions } = builtInInterview({ difficulty, totalQuestions: 10 });
    for (const question of JSON.parse(JSON.stringify(builtInQuestions))) {
      const example = exampleForQuestion(question);
      assert.ok(example, question);
      const input = JSON.stringify(example.input);
      const expected = JSON.stringify(example.expected);
      assert.deepEqual(customCase({ input, expected }), example);
    }
  }
  assert.equal(exampleForQuestion("Unknown saved prompt"), undefined);
});

test("a server response takes priority over a network error label", () => {
  const error = { code: "ERR_NETWORK", response: { status: 503, data: { message: "Try in a minute." } } };
  assert.equal(requestError(error), "Try in a minute.");
  assert.match(requestError({ response: { status: 500, data: "<html>error</html>" } }), /temporarily unavailable/);
  assert.match(requestError({ code: "ECONNABORTED" }), /too long/);
  assert.doesNotMatch(requestError({ code: "ERR_NETWORK" }), /check your connection/i);
});

test("outages allow recovery, but cancellation, auth and validation errors do not", () => {
  for (const status of [408, 429, 500, 502, 503, 504]) {
    assert.ok(serviceUnavailable({ response: { status } }));
  }
  for (const status of [400, 401, 403, 404, 413]) {
    assert.equal(serviceUnavailable({ code: "ERR_NETWORK", response: { status } }), false);
  }
  for (const code of ["ECONNABORTED", "ETIMEDOUT", "ERR_NETWORK"]) assert.ok(serviceUnavailable({ code }));
  assert.equal(serviceUnavailable({ code: "ERR_CANCELED" }), false);
  assert.equal(serviceUnavailable(new Error("unexpected error")), false);
});

test("built-in Algorithms rounds survive draft reload and end after the requested number of distinct questions", () => {
  for (const difficulty of ["Easy", "Medium", "Hard"]) {
    for (const totalQuestions of [3, 5, 10]) {
      const session = builtInInterview({ difficulty, totalQuestions });
      const { builtInQuestions, interviewId } = JSON.parse(JSON.stringify(session));
      assert.match(interviewId, /^[a-f0-9]{24}$/);
      assert.equal(builtInQuestions.length, totalQuestions);
      assert.equal(new Set(builtInQuestions).size, totalQuestions);
      assert.equal(session.question, builtInQuestions[0]);
      for (let number = 1; number < totalQuestions; number++) {
        assert.deepEqual(nextBuiltInQuestion(builtInQuestions, number), {
          type: "NEXT_QUESTION", nextQuestion: builtInQuestions[number],
        });
      }
      assert.deepEqual(nextBuiltInQuestion(builtInQuestions, totalQuestions), { type: "END_INTERVIEW" });
    }
  }
});

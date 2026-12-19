import test from "node:test";
import assert from "node:assert/strict";
import { api, requestError, serviceUnavailable } from "../src/config.js";
import { questionHistory } from "../src/interviews.js";
import { builtInInterview, exampleForQuestion, nextBuiltInQuestion } from "../src/coding/interviewQuestions.js";
import { customCase } from "../src/coding/solution.js";

test("question uploads shrink older answers but keep recent context and the original transcript", () => {
  const turns = Array.from({ length: 12 }, (_, i) => ({
    question: "Question " + i, answer: " ".repeat(400) + "a".repeat(11000) + i, followUp: false,
  }));
  const history = questionHistory(turns);
  assert.deepEqual(history.map(turn => turn.question), turns.map(turn => turn.question));
  assert.equal(history[0].answer, "a".repeat(300));
  assert.equal(history.at(-2).answer, turns.at(-2).answer);
  assert.equal(history.at(-1).answer, turns.at(-1).answer);
  assert.ok(JSON.stringify(history).length < JSON.stringify(turns).length / 4);
  assert.ok(turns[0].answer.endsWith("0"));
});

test("a transient read recovers once and persistent failure stops after the second attempt", async () => {
  for (const recover of [true, false]) {
    let attempts = 0;
    const request = api.get("/interview/dashboard", {
      adapter: async config => {
        attempts++;
        if (attempts === 2 && recover) return { config, status: 200, data: { ok: true } };
        throw Object.assign(new Error("Gateway"), { config, response: { status: 503 } });
      },
    });
    if (recover) assert.equal((await request).data.ok, true);
    else await assert.rejects(request, /Gateway/);
    assert.equal(attempts, 2);
  }
});

test("submissions, expired sessions, quota limits and explicit retry times are never replayed", async () => {
  for (const [method, status, headers] of [
    ["post", 503], ["get", 401], ["get", 429], ["get", 503, { "retry-after": "10" }],
  ]) {
    let attempts = 0;
    await assert.rejects(api.request({
      url: "/interview/test", method,
      adapter: async config => {
        attempts++;
        throw Object.assign(new Error("Unavailable"), { config, response: { status, headers } });
      },
    }), /Unavailable/);
    assert.equal(attempts, 1);
  }
});

test("leaving during a network retry prevents another request", async () => {
  const controller = new AbortController();
  let attempts = 0;
  const request = api.get("/interview/history", {
    signal: controller.signal,
    adapter: async config => {
      attempts++;
      setTimeout(() => controller.abort(), 20);
      throw Object.assign(new Error("Offline"), { config, code: "ERR_NETWORK" });
    },
  });
  await assert.rejects(request, { code: "ERR_CANCELED" });
  assert.equal(attempts, 1);
});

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

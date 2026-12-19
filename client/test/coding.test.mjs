import { test } from "node:test";
import assert from "node:assert/strict";
import { problems } from "../src/coding/problems.js";
import { activeCode, customCase, interviewAnswer, interviewProblem, starter } from "../src/coding/solution.js";
import { javaType } from "../src/coding/javaInput.js";
import { runJavaScript } from "../src/coding/javascript.js";
import { pythonRunner } from "../src/coding/python.js";
import { resultFor, runCases } from "../src/coding/run.js";

const solutions = {
  repeat: "const seen = new Set(); for(const n of x) {if(seen.has(n)) return n; seen.add(n)} return null",
  word: "const seen = new Set(); for(const w of x.toLowerCase().match(/[a-z]+/g)||[]) {if(seen.has(w)) return w; seen.add(w)} return ''",
  brackets: "const s=[]; for(const c of x) {const i=')]}'.indexOf(c); if(i<0)s.push(c); else if(s.pop()!=='([{'.at(i))return false} return !s.length",
  rooms: "return Math.max(0,...x.map(([t])=>x.filter(([a,b])=>a<=t&&b>t).length))",
  products: "return x.map((_,i)=>x.reduce((p,n,j)=>i===j?p:p*n,1))",
  histogram: "let max=0; for(let i=0;i<x.length;i++){let h=x[i];for(let j=i;j<x.length;j++){h=Math.min(h,x[j]);max=Math.max(max,h*(j-i+1))}}return max",
};

test("every example and edge case agrees with a reference implementation", async () => {
  for (const problem of problems) {
    for (const sample of problem.cases) {
      const code = "function solve(x) {" + solutions[problem.id] + "}";
      const raw = await runJavaScript(code, sample.input);
      assert.equal(resultFor(sample, raw).passed, true, problem.id + JSON.stringify(sample.input));
    }
  }
});

test("JavaScript isolates cases, limits logs, and reports syntax and timeout errors", async () => {
  const code = 'function solve(x) {console.log("a".repeat(5000));globalThis.n=(globalThis.n||0)+1;return [typeof document,typeof fetch,n,x]}';
  for (let i = 0; i < 2; i++) {
    const result = await runJavaScript(code, "a quoted \"value\"");
    assert.deepEqual(result.value, ["undefined", "undefined", 1, 'a quoted "value"']);
    assert.equal(result.logs.length, 4096);
  }
  await assert.rejects(runJavaScript("function solve(", null), /SyntaxError/);
  await assert.rejects(runJavaScript("function solve(){return [0/0]}", null), /finite/);
  await assert.rejects(runJavaScript("function solve(){return new Set()}", null), /JSON/);
  await assert.rejects(runJavaScript("function solve(){ while(true){} }", null), /Time limit/);
});

const pythonSolutions = {
  repeat: `seen = set()
    for n in x:
        if n in seen:
            return n
        seen.add(n)
    return None`,
  word: `seen = set()
    word = ""
    for c in x.lower() + " ":
        if "a" <= c <= "z":
            word += c
        elif word:
            if word in seen:
                return word
            seen.add(word)
            word = ""
    return ""`,
  brackets: `stack = []
    pairs = {")": "(", "]": "[", "}": "{"}
    for c in x:
        if c in pairs:
            if not stack or stack.pop() != pairs[c]:
                return False
        else:
            stack.append(c)
    return not stack`,
  rooms: `count = 0
    for t, end in x:
        count = max(count, len([1 for a, b in x if a <= t < b]))
    return count`,
  products: `result = []
    product = 1
    for n in x:
        result.append(product)
        product *= n
    product = 1
    for i in range(len(x)-1, -1, -1):
        result[i] *= product
        product *= x[i]
    return result`,
  histogram: `area = 0
    for i in range(len(x)):
        h = x[i]
        for j in range(i, len(x)):
            h = min(h, x[j])
            area = max(area, h * (j-i+1))
    return area`,
};

test("Python runs every example and edge case, captures prints and reports errors", async () => {
  const runner = await pythonRunner(new AbortController().signal);
  try {
    for (const problem of problems) {
      const code = "def solve(x):\n    print(len(x))\n    " + pythonSolutions[problem.id];
      for (const sample of problem.cases) {
        const raw = await runner.run(code, sample.input);
        assert.equal(resultFor(sample, raw).passed, true, problem.id + JSON.stringify(sample.input));
        assert.equal(raw.logs.trim(), String(sample.input.length));
      }
    }
    const input = { items: [1, 2, 3] };
    const raw = await runner.run("def solve(x):\n    return {'n': len(x['items'])}", input);
    assert.equal(resultFor({ input, expected: { n: 3 } }, raw).passed, true);
    await assert.rejects(runner.run("def solve(x):\n    return 1/0", 1), /zero/i);
  } finally {
    await runner.close();
  }
});

test("an exception on one case preserves earlier results and runs the next input", async () => {
  const code = "def solve(x):\n    return 10 / x";
  const cases = [2, 0, 5].map(input => ({ input, expected: input ? 10 / input : null }));
  const controller = new AbortController();
  const results = await runCases("python", code, cases, controller.signal);
  assert.deepEqual(results.map(r => r.passed), [true, false, true]);
  assert.match(results[1].error, /zero/i);
  assert.equal(results[2].output, "2");
  await assert.rejects(runCases("python", code, [cases[1]], controller.signal), /zero/i);
  controller.abort();
  await assert.rejects(runCases("python", code, cases, controller.signal), { name: "AbortError" });
});

test("blank and malformed tests identify the field to fix before running", () => {
  for (const input of [undefined, "", "   ", "[123"]) {
    assert.throws(() => customCase({ input }), { field: "input", message: /JSON/ });
  }
  assert.throws(() => customCase({ input: "[]", expected: "True" }), {
    field: "expected", message: /Expected output must be valid JSON/,
  });
});

test("custom tests distinguish missing expectations and explicit null", () => {
  assert.equal(resultFor(customCase({ input: "42" }), { value: 42 }).passed, null);
  const test = customCase({ input: "null", expected: "null" });
  assert.equal(test.input, null);
  assert.equal(resultFor(test, { value: null }).passed, true);
  assert.equal(resultFor(customCase({ input: "[]", expected: "[1,2]" }), { value: [2, 1] }).passed, false);
  assert.equal(resultFor(customCase({ input: "{}", expected: '{"a":1,"b":2}' }), { value: { b: 2, a: 1 } }).passed, true);
  assert.throws(() => resultFor({ expected: null }, { value: Infinity }), /finite/);
});

test("submitting includes the chosen solution once, omits test input and preserves explanation-only answers", () => {
  const session = { interviewType: "DSA", answer: "Linear time.", coding: { language: "python", input: "private", javascript: "unused" } };
  session.coding.python = starter("python");
  assert.equal(interviewAnswer(session), session.answer);
  session.coding.python = "def solve(x):\n    return sum(x)";
  assert.equal(interviewAnswer(session), "Python solution\n" + session.coding.python + "\n\nExplanation\nLinear time.");
  assert.equal(interviewAnswer({ ...session, previousCode: session.coding.python }), session.answer);
  assert.equal(interviewAnswer({ ...session, interviewType: "HR" }), session.answer);
});

test("Java starters use the input type across all cases, including empty arrays", () => {
  const types = ["int[]", "String", "String", "int[][]", "int[]", "int[]"];
  for (const [i, problem] of problems.entries()) {
    const code = starter("java", problem);
    assert.ok(code.includes("solve(" + types[i] + " " + problem.parameter + ")"));
    assert.match(code, /class Solution/);
  }
  assert.equal(javaType([[], ["a", "b"]]), "String[]");
  assert.equal(javaType([[[]], [[2, 4]]]), "int[][]");
  assert.equal(javaType([[2, 0.25]]), "double[]");
  assert.equal(javaType([[2, 2147483648]]), "long[]");
  assert.equal(javaType([[true, false]]), "boolean[]");
  assert.equal(javaType([[2, null, 3]]), "Object[]");
  assert.equal(javaType([]), "Object");
});

test("Java interview code follows the sample signature and never submits test inputs or unchanged drafts", () => {
  const samples = [{ input: { numbers: [200, 300], target: 500 }, expected: [0, 1] },
    { input: { numbers: [2, 3, 4], target: 7 }, expected: [1, 2] }];
  const session = { interviewType: "DSA", samples, coding: { language: "java", input: "private" } };
  const task = interviewProblem(session);
  assert.deepEqual(task.cases, samples);
  const initial = activeCode(session.coding, task);
  assert.match(initial, /solve\(Map<String, Object> data\)/);
  assert.ok(initial.includes('int[] numbers = (int[]) data.get("numbers");'));
  assert.ok(initial.includes('int target = (int) data.get("target");'));
  session.coding.java = initial;
  assert.equal(interviewAnswer(session), "");
  session.coding.java = initial.replace("return null;", "return new int[]{0, 1};");
  const answer = interviewAnswer(session);
  assert.match(answer, /^Java solution/);
  assert.doesNotMatch(answer, /private|200|500/);
  const followUp = JSON.parse(JSON.stringify({ ...session, previousCode: session.coding.java, followUp: true }));
  assert.deepEqual(interviewProblem(followUp).cases, samples);
  assert.equal(interviewAnswer(followUp), "");
  assert.equal(interviewAnswer({ ...followUp, answer: "Linear time." }), "Linear time.");
});

test("older drafts and built-in examples stay usable in Java without live samples", () => {
  const draft = { interviewType: "DSA", firstQuestion: problems[0].prompt, coding: { language: "java" } };
  assert.equal(interviewProblem(draft), undefined);
  assert.match(activeCode(draft.coding), /solve\(Object data\)/);
  const builtIn = { ...draft, builtInQuestions: [draft.firstQuestion] };
  assert.match(activeCode(draft.coding, interviewProblem(builtIn)), /solve\(int\[\] data\)/);
  assert.equal(interviewAnswer(builtIn), "");
});

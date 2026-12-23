const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Types } = require("mongoose");
process.env.GEMINI_API_KEY = "offline-test";
const { startInterview, submitAnswer, evaluateInterview } = require("../controllers/interviewController");
const { createModelPolicy } = require("../services/modelPolicy");
const Interview = require("../models/Interview");

const settings = { interviewType: "HR", experience: "Fresher", difficulty: "Easy", totalQuestions: 3 };
const question = "Can you tell me about a disagreement with a teammate on a shared project?";
const turn = { question, answer: "We reviewed the requirements and found a compromise.", questionNumber: 1 };
const report = {
    overallScore: 71, technicalScore: 72, communicationScore: 73, problemSolvingScore: 74, confidenceScore: 75,
    strengths: ["Specific", "Clear", "Focused"], improvements: ["Quantify", "Explain", "Reflect"],
    feedback: "Give more detail on the final agreement.", answerNotes: ["Describe your own actions."], topicScores: [],
};

function response() {
    return {
        code: 200,
        status(code) { this.code = code; return this; },
        json(data) { this.body = data; return this; },
    };
}

function generated(text) {
    return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
}

test("two recent primary failures prefer the backup temporarily and other operations are independent", () => {
    let time = 1000;
    const policy = createModelPolicy(6500, 10000, () => time);
    const other = createModelPolicy(12000, 18000, () => time);
    const [primary, backup] = policy.attempts().map(item => item.model);
    policy.failed(primary);
    assert.equal(policy.attempts()[0].model, primary);
    policy.succeeded(primary);
    policy.failed(primary);
    time += 50000;
    policy.failed(primary);
    assert.equal(policy.attempts()[0].model, primary);
    policy.failed(primary);
    assert.deepEqual(policy.attempts(), [{ model: backup, timeout: 6500 }, { model: primary, timeout: 10000 }]);
    assert.equal(other.attempts()[0].model, primary);
    time += 45000;
    assert.equal(policy.attempts()[0].model, primary);
});

test("a stalled question is aborted before trying the backup, with a bounded local deadline", async t => {
    const deadlines = [];
    t.mock.method(AbortSignal, "timeout", ms => {
        deadlines.push(ms);
        const controller = new AbortController();
        if (deadlines.length === 1) setImmediate(() => controller.abort());
        return controller.signal;
    });
    const calls = [];
    t.mock.method(globalThis, "fetch", (url, options) => {
        calls.push(options.signal);
        if (calls.length === 1) return new Promise((_, reject) => {
            options.signal.addEventListener("abort", () => reject(options.signal.reason), { once: true });
        });
        assert.ok(calls[0].aborted);
        return generated(question);
    });
    const res = response();
    await startInterview({ body: settings }, res);
    assert.deepEqual(deadlines, [6500, 10000]);
    assert.equal(calls.length, 2);
    assert.equal(res.body.question, question);
});

test("a disconnected browser cancels question work without spending a fallback request", async t => {
    let controller;
    const fetch = t.mock.method(globalThis, "fetch", (url, options) => {
        controller.abort();
        assert.ok(options.signal.aborted);
        return Promise.reject(options.signal.reason);
    });
    for (const handler of [startInterview, submitAnswer]) {
        controller = new AbortController();
        const res = response();
        await handler({ generationSignal: controller.signal, body: { ...settings, currentQuestion: question,
            answer: turn.answer, questionNumber: 1 } }, res);
        assert.equal(res.body, undefined);
    }
    assert.equal(fetch.mock.callCount(), 2);
    assert.ok(fetch.mock.calls.every(call => call.arguments[1].signal?.aborted));
});

test("simultaneous retries share one scorecard, while other accounts and interview IDs stay separate", async t => {
    const user = { id: new Types.ObjectId().toString() };
    const other = { id: new Types.ObjectId().toString() };
    const id = new Types.ObjectId().toString();
    const another = new Types.ObjectId().toString();
    const find = t.mock.method(Interview.collection, "findOne", () => null);
    const write = t.mock.method(Interview.collection, "findOneAndUpdate", (filter, update) => update.$setOnInsert);
    const requests = [];
    t.mock.method(globalThis, "fetch", (url, options) => {
        requests.push(JSON.parse(options.body));
        return generated(JSON.stringify(report));
    });
    const run = async (owner, interviewId) => {
        const res = response();
        await evaluateInterview({ user: owner, body: { ...settings, interviewId, conversation: [turn] } }, res);
        assert.equal(res.code, 200);
        return res.body;
    };
    const [first, retry] = await Promise.all([run(user, id), run(user, id.toUpperCase()), run(other, id), run(user, another)]);
    assert.deepEqual(first, retry);
    assert.equal(requests.length, 3);
    assert.equal(find.mock.callCount(), 3);
    assert.equal(write.mock.callCount(), 3);
    const schema = requests[0].generationConfig.responseJsonSchema;
    assert.equal(schema.properties.answerNotes.minItems, 1);
    assert.equal(schema.properties.answerNotes.maxItems, 1);
    assert.equal(schema.properties.improvements.minItems, 3);
    assert.ok(schema.properties.topicScores.items.properties.topic.enum.includes("Teamwork"));
});

test("a retry with changed answers never pairs those answers with the original score", async t => {
    const user = { id: new Types.ObjectId().toString() };
    const interviewId = new Types.ObjectId().toString();
    const saved = { ...report, conversation: [{ ...turn, followUp: false }] };
    const find = t.mock.method(Interview.collection, "findOne", (filter, options) =>
        options.projection.conversation ? saved : report);
    const ai = t.mock.method(globalThis, "fetch", assert.fail);
    const submit = async conversation => {
        const res = response();
        await evaluateInterview({ user, body: { ...settings, interviewId, conversation } }, res);
        return res;
    };
    const retry = await submit([turn]);
    assert.equal(retry.code, 200);
    assert.deepEqual(retry.body.result, report);
    for (const turns of [[{ ...turn, answer: "A different answer" }], [{ ...turn, question: "Different question?" }], [turn, turn]]) {
        const conflict = await submit(turns);
        assert.equal(conflict.code, 409);
        assert.equal(conflict.body.code, "INTERVIEW_ANSWERS_CONFLICT");
        assert.equal(conflict.body.result, undefined);
        assert.ok(Types.ObjectId.isValid(conflict.body.separateReportId));
        assert.notEqual(String(conflict.body.separateReportId), interviewId);
    }
    // An older record without an answer transcript cannot prove a match either.
    delete saved.conversation;
    assert.equal((await submit([turn])).code, 409);
    assert.equal(find.mock.callCount(), 5);
    assert.equal(ai.mock.callCount(), 0);
});

test("two tabs sharing a pending evaluation only receive feedback for matching answers", async t => {
    const user = { id: new Types.ObjectId().toString() };
    const interviewId = new Types.ObjectId().toString();
    t.mock.method(Interview.collection, "findOne", () => null);
    const write = t.mock.method(Interview.collection, "findOneAndUpdate", (filter, update, options) =>
        options.projection.conversation ? { ...report, conversation: update.$setOnInsert.conversation } : report);
    const ai = t.mock.method(globalThis, "fetch", () => generated(JSON.stringify(report)));
    const first = response(), second = response();
    await Promise.all([first, second].map((res, i) => evaluateInterview({ user,
        body: { ...settings, interviewId, conversation: [i ? { ...turn, answer: "My own answer." } : turn] },
    }, res)));
    assert.equal(first.code, 200);
    assert.equal(first.body.result.conversation, undefined);
    assert.equal(second.code, 409);
    assert.equal(second.body.code, "INTERVIEW_ANSWERS_CONFLICT");
    assert.equal(ai.mock.callCount(), 1);
    assert.equal(write.mock.callCount(), 1);
});

test("failed scoring leaves no pending job or partial report and a manual retry can finish", async t => {
    const user = { id: new Types.ObjectId().toString() };
    const body = { ...settings, interviewId: new Types.ObjectId().toString(), conversation: [turn] };
    t.mock.method(Interview.collection, "findOne", () => null);
    const write = t.mock.method(Interview.collection, "findOneAndUpdate", (_, update) =>
        ({ ...report, conversation: update.$setOnInsert.conversation }));
    let attempts = 0;
    t.mock.method(globalThis, "fetch", () => ++attempts <= 2
        ? Response.json({ error: { message: "Busy" } }, { status: 503 })
        : generated(JSON.stringify(report)));
    const submissions = [response(), response()];
    await Promise.all(submissions.map(res => evaluateInterview({ user, body }, res)));
    assert.deepEqual(submissions.map(res => res.code), [503, 503]);
    assert.equal(attempts, 2);
    assert.equal(write.mock.callCount(), 0);
    const retry = response();
    await evaluateInterview({ user, body }, retry);
    assert.equal(retry.code, 200);
    assert.equal(attempts, 3);
    assert.equal(write.mock.callCount(), 1);
});

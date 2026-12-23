const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Types } = require("mongoose");

process.env.GEMINI_API_KEY = "offline-test";
const {
    startInterview, submitAnswer, evaluateInterview, getInterview, getInterviewHistory, deleteInterview,
} = require("../controllers/interviewController");
const Interview = require("../models/Interview");

const settings = { interviewType: "HR", experience: "Fresher", difficulty: "Easy" };
const turn = { question: "How did you handle a disagreement?", answer: "We compared the options together." };
const evaluation = { overallScore: 70, technicalScore: 65, problemSolvingScore: 75,
    communicationScore: 70, confidenceScore: 70, strengths: ["Clear", "Relevant", "Specific"],
    improvements: ["Quantify the result", "Give context", "Discuss alternatives"], feedback: "Explain the outcome." };
const user = { id: new Types.ObjectId().toString() };
function response() {
    return {
        code: 200,
        headers: {},
        set(name, value) { this.headers[name] = value; return this; },
        status(code) { this.code = code; return this; },
        json(body) { this.body = body; return this; },
    };
}

function modelResponse(value) {
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] });
}

const algorithms = { ...settings, interviewType: "DSA", role: "", totalQuestions: "3" };
const shortProblem = "Given an array of integers, return the length of its longest contiguous subarray with sum zero. Return zero if none exists.";
const samples = [
    { inputJson: "[2,-2,1]", expectedJson: "2" },
    { inputJson: "[]", expectedJson: "0" },
];
const problem = { question: shortProblem, samples };
const decoded = [{ input: [2, -2, 1], expected: 2 }, { input: [], expected: 0 }];
const questionResponse = (text, finishReason = "STOP") =>
    Response.json({ candidates: [{ finishReason, content: { parts: [{ text }] } }] });

test("three-question Algorithms starts on a complete compact problem without a second request", async t => {
    const ai = t.mock.method(globalThis, "fetch", () => questionResponse("```json\n" + JSON.stringify(problem) + "\n```"));
    const res = response();
    await startInterview({ body: algorithms }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.totalQuestions, 3);
    assert.deepEqual(res.body.samples, decoded);
    const config = JSON.parse(ai.mock.calls[0].arguments[1].body).generationConfig;
    assert.equal(config.responseMimeType, "application/json");
    assert.deepEqual(config.responseJsonSchema.required, ["question", "samples"]);
    assert.equal(res.body.question, shortProblem);
    assert.ok(Types.ObjectId.isValid(res.body.interviewId));
    assert.equal(ai.mock.callCount(), 1);
});

test("Algorithms retries truncated output even when it ends with punctuation", async t => {
    const replies = [questionResponse(JSON.stringify(problem), "MAX_TOKENS"), modelResponse(problem)];
    t.mock.method(globalThis, "fetch", () => replies.shift());
    const res = response();
    await startInterview({ body: algorithms }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.question, shortProblem);
    assert.equal(replies.length, 0);
});

test("new coding topics have fresh examples, follow-ups and the end have none", async t => {
    const replies = [
        { ...problem, type: "FOLLOW_UP", question: "How much memory would your implementation use?" },
        { ...problem, type: "NEXT_QUESTION" },
        { type: "END_INTERVIEW", question: null, samples: [] },
    ];
    const ai = t.mock.method(globalThis, "fetch", () => modelResponse(replies.shift()));
    const body = { ...algorithms, totalQuestions: 3, currentQuestion: shortProblem, answer: "Use prefix sums." };
    for (const [questionNumber, followUp, type] of [[1, false, "FOLLOW_UP"], [1, true, "NEXT_QUESTION"], [3, false, "END_INTERVIEW"]]) {
        const res = response();
        await submitAnswer({ body: { ...body, questionNumber, followUp } }, res);
        assert.equal(res.code, 200);
        assert.equal(res.body.type, type);
        assert.deepEqual(res.body.samples, type === "NEXT_QUESTION" ? decoded : undefined);
    }
    assert.equal(ai.mock.callCount(), 3);
});

test("bad or duplicate samples trigger a bounded retry and never reach the editor", async t => {
    const replies = [
        { ...problem, samples: [samples[0], { inputJson: "[]", expectedJson: "None" }] },
        { ...problem, samples: [samples[0], samples[0]] },
    ];
    const ai = t.mock.method(globalThis, "fetch", () => modelResponse(replies.shift()));
    const res = response();
    await startInterview({ body: algorithms }, res);
    assert.equal(res.code, 503);
    assert.equal(ai.mock.callCount(), 2);
    assert.equal(res.body.samples, undefined);
});

test("sample JSON preserves keys, strings, booleans, arrays and explicit null", () => {
    const { decodeSamples } = require("../services/codingSamples");
    const first = { inputJson: '{"s":"()"}', expectedJson: "true" };
    const second = { inputJson: '{"s":""}', expectedJson: "null" };
    assert.deepEqual(decodeSamples([first, second]), [
        { input: { s: "()" }, expected: true }, { input: { s: "" }, expected: null },
    ]);
    assert.throws(() => decodeSamples([first, { ...second, inputJson: '{"text":"("}' }]));
    for (const invalid of ["1e999", "[0,".repeat(20) + "0" + "]".repeat(20), " ".repeat(4096) + "0"]) {
        assert.throws(() => decodeSamples([first, { ...second, expectedJson: invalid }]));
    }
});

test("unusable Algorithms questions return a recoverable service error", async t => {
    const replies = [questionResponse("Given the array"), questionResponse("")];
    t.mock.method(globalThis, "fetch", () => replies.shift());
    const res = response();
    await startInterview({ body: algorithms }, res);
    assert.equal(res.code, 503);
    assert.match(res.body.message, /complete response/);
    assert.equal(replies.length, 0);
});

test("a provider credential rejection is distinct from an expired InterviewIQ session", async t => {
    const ai = t.mock.method(globalThis, "fetch", () =>
        Response.json({ error: { message: "private provider details" } }, { status: 403 }));
    const res = response();
    await startInterview({ body: algorithms }, res);
    assert.equal(res.code, 503);
    assert.doesNotMatch(res.body.message, /private/);
    assert.equal(ai.mock.callCount(), 1);
});

test("missing, unreadable, ambiguous and oversized resumes never reach the model", async t => {
    const ai = t.mock.method(globalThis, "fetch", () => { throw Error("Unexpected AI request"); });
    for (const buffer of [null, Buffer.from("A Word document"), Buffer.from("%PDF-unreadable")]) {
        const res = response();
        await startInterview({ body: { ...settings, interviewType: "Resume" }, file: buffer && { buffer } }, res);
        assert.equal(res.code, 400);
    }
    for (const resumeText of [true, 3, [], {}, "", "    ", "a".repeat(20001)]) {
        const res = response();
        await startInterview({ body: { ...settings, interviewType: "Resume", resumeText } }, res);
        assert.equal(res.code, 400);
    }
    const res = response();
    await startInterview({
        body: { ...settings, interviewType: "Resume", resumeText: "A second source" },
        file: { buffer: Buffer.from("%PDF-1.4") },
    }, res);
    assert.equal(res.code, 400);
    assert.equal(ai.mock.callCount(), 0);
});

test("a resume interview accepts reviewed OCR or pasted text without uploading the PDF", async t => {
    const question = "How did you verify the search results for your project?";
    const calls = [];
    t.mock.method(globalThis, "fetch", (_, options) => {
        calls.push(JSON.stringify(JSON.parse(options.body).contents));
        return questionResponse(question);
    });
    for (const text of ["Built a search engine for project notes.", "x".repeat(20000)]) {
        const res = response();
        await startInterview({ body: { ...settings, interviewType: "Resume", totalQuestions: 3,
            resumeText: "  " + text + "\n" } }, res);
        assert.equal(res.code, 200);
        assert.equal(res.body.question, question);
        assert.equal(res.body.totalQuestions, 3);
        assert.equal(res.body.resumeText, text);
        assert.ok(calls.at(-1).includes(text));
    }
    assert.equal(calls.length, 2);
});

test("the first question cannot end an interview and a follow-up stays on the same topic", async t => {
    const replies = [{ type: "END_INTERVIEW" }, { type: "FOLLOW_UP", question: "What was the outcome?" }];
    t.mock.method(globalThis, "fetch", () => modelResponse(replies.shift()));
    const res = response();
    await submitAnswer({ body: { ...settings, currentQuestion: turn.question, answer: turn.answer, questionNumber: 1 } }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.type, "FOLLOW_UP");
    assert.equal(replies.length, 0);
});

test("question ten cannot advance to an eleventh main question", async t => {
    const replies = [{ type: "NEXT_QUESTION", question: "Another question?" }, { type: "END_INTERVIEW" }];
    t.mock.method(globalThis, "fetch", () => modelResponse(replies.shift()));
    const res = response();
    await submitAnswer({ body: { ...settings, currentQuestion: turn.question, answer: turn.answer, questionNumber: 10 } }, res);
    assert.equal(res.body.type, "END_INTERVIEW");
    assert.equal(replies.length, 0);
});

test("a short session finishes on its configured question and never repeats a follow-up", async t => {
    const responses = [
        { type: "FOLLOW_UP", question: "Another follow-up?" },
        { type: "NEXT_QUESTION", question: "What about a different topic?" },
        { type: "END_INTERVIEW" },
    ];
    const ai = t.mock.method(globalThis, "fetch", () => modelResponse(responses.shift()));
    const body = { ...settings, currentQuestion: turn.question, answer: turn.answer, totalQuestions: 3 };
    for (const [questionNumber, followUp, expected] of [
        [2, true, "NEXT_QUESTION"], [3, false, "END_INTERVIEW"], [3, true, "END_INTERVIEW"],
    ]) {
        const res = response();
        await submitAnswer({ body: { ...body, questionNumber, followUp } }, res);
        assert.equal(res.body.type, expected);
    }
    assert.equal(ai.mock.callCount(), 3);
});

test("incorrect question counts are rejected before contacting the model", async t => {
    const ai = t.mock.method(globalThis, "fetch", () => { throw Error("Unexpected AI request"); });
    for (const totalQuestions of [0, "7", "abc", ""]) {
        const res = response();
        await startInterview({ body: { ...settings, totalQuestions } }, res);
        assert.equal(res.code, 400);
    }
    const res = response();
    await submitAnswer({ body: { ...settings, currentQuestion: turn.question, answer: turn.answer,
        totalQuestions: 5, questionNumber: 6 } }, res);
    assert.equal(res.code, 400);
    assert.equal(ai.mock.callCount(), 0);
});

test("saved reports require the current owner and a valid record ID", async t => {
    const id = new Types.ObjectId().toString();
    const lookup = t.mock.method(Interview.collection, "findOne", filter => {
        assert.equal(String(filter.user), user.id);
        assert.equal(String(filter._id), id);
        return null;
    });
    for (const value of [id, "invalid"]) {
        const res = response();
        await getInterview({ user, params: { id: value } }, res);
        assert.equal(res.code, 404);
    }
    assert.equal(lookup.mock.callCount(), 1);
});

test("deleting one report is owner-scoped and leaves the other reports untouched", async t => {
    const id = new Types.ObjectId().toString();
    const sibling = new Types.ObjectId().toString();
    const outsider = { id: new Types.ObjectId().toString() };
    const records = new Set([id, sibling]);
    const deletion = t.mock.method(Interview.collection, "deleteOne", async filter => {
        const removed = String(filter.user) === user.id && records.delete(String(filter._id));
        return { acknowledged: true, deletedCount: Number(removed) };
    });
    for (const [actor, key, expected] of [[user, "bad-id", 404], [outsider, id, 404], [user, id, 200], [user, id, 404]]) {
        const res = response();
        await deleteInterview({ user: actor, params: { id: key } }, res);
        assert.equal(res.code, expected);
        assert.equal(res.body.success, expected === 200);
        if (expected === 404) assert.equal(res.body.code, "INTERVIEW_NOT_FOUND");
    }
    assert.equal(deletion.mock.callCount(), 3);
    assert.deepEqual([...records], [sibling]);
});

test("paginated search treats punctuation literally and leaves answers out of summaries", async t => {
    t.mock.method(Interview.collection, "find", (filter, options) => {
        assert.equal(String(filter.user), user.id);
        assert.equal(filter.interviewType, "Technical");
        assert.equal(filter.$or[0].role.test("C++"), true);
        assert.equal(filter.$or[0].role.test("C"), false);
        assert.equal(options.skip, 10);
        assert.equal(options.limit, 10);
        assert.equal(options.projection.overallScore, 1);
        assert.equal(options.projection.conversation, undefined);
        return { toArray: async () => [] };
    });
    t.mock.method(Interview.collection, "countDocuments", () => 21);
    const res = response();
    await getInterviewHistory({ user, query: { format: "Technical", q: "C++", page: "2" } }, res);
    assert.equal(res.body.pages, 3);
    assert.equal(res.body.total, 21);
});

test("history search recognizes format labels without dropping the account or format filter", async t => {
    const filters = [];
    t.mock.method(Interview.collection, "find", filter => {
        filters.push(filter);
        return { toArray: async () => [] };
    });
    t.mock.method(Interview.collection, "countDocuments", () => 0);
    for (const [q, format] of [["Algorithm", "DSA"], ["behavioral", "HR"]]) {
        const res = response();
        await getInterviewHistory({ user, query: { q, page: "1", format } }, res);
        assert.equal(res.code, 200);
        const filter = filters.at(-1);
        assert.equal(String(filter.user), user.id);
        assert.equal(filter.interviewType, format);
        assert.ok(filter.$or.some(condition => condition.interviewType === format));
    }
});

test("a rate-limited request returns an actionable response immediately", async t => {
    const ai = t.mock.method(globalThis, "fetch", () => Response.json({ error: { message: "Quota reached" } }, { status: 429 }));
    const res = response();
    await startInterview({ body: settings }, res);
    assert.equal(res.code, 429);
    assert.equal(res.headers["Retry-After"], undefined);
    assert.equal(ai.mock.callCount(), 1);
});

test("a long retry delay is readable and the header preserves the full duration", async t => {
    const error = { details: [
        { "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "55720s" },
    ] };
    t.mock.method(globalThis, "fetch", () => Response.json({ error }, { status: 429 }));
    const res = response();
    await startInterview({ body: settings }, res);
    assert.equal(res.code, 429);
    assert.equal(res.headers["Retry-After"], "55720");
    assert.match(res.body.message, /15h 29m/);
});

test("a rate-limited evaluation exposes only the wait time and can be retried safely", async t => {
    const interviewId = new Types.ObjectId().toString();
    const req = { user, body: { ...settings, interviewId, conversation: [turn] } };
    const error = { message: "private quota information", details: [
        { "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "12.4s" },
    ] };
    const replies = [Response.json({ error }, { status: 429 }), modelResponse(evaluation)];
    const ai = t.mock.method(globalThis, "fetch", () => replies.shift());
    t.mock.method(Interview.collection, "findOne", () => null);
    const write = t.mock.method(Interview.collection, "findOneAndUpdate", (_, update) =>
        ({ ...evaluation, conversation: update.$setOnInsert.conversation }));
    const failed = response();
    await evaluateInterview(req, failed);
    assert.equal(failed.code, 429);
    assert.equal(failed.headers["Retry-After"], "13");
    assert.match(failed.body.message, /13 seconds/);
    assert.doesNotMatch(JSON.stringify(failed.body), /private quota information/);
    assert.equal(ai.mock.callCount(), 1);
    assert.equal(write.mock.callCount(), 0);
    const retry = response();
    await evaluateInterview(req, retry);
    assert.equal(retry.code, 200);
    assert.equal(retry.body.interviewId, interviewId);
    assert.equal(write.mock.callCount(), 1);
});

test("questions use the fast model first and switch once on timeout", async t => {
    const question = "How did you handle a deadline that your team could not meet?";
    const next = { type: "FOLLOW_UP", question: "What did you tell the customer?" };
    const models = [];
    const deadlines = [];
    t.mock.method(globalThis, "fetch", (input, options) => {
        const url = typeof input === "string" ? input : input.url || String(input);
        models.push(new URL(url).pathname.split("/").pop().split(":")[0]);
        deadlines.push(new Headers(options?.headers || input.headers).get("X-Server-Timeout"));
        if (models.length % 2) {
            return Response.json({ error: { code: 504, message: "Deadline exceeded" } }, { status: 504 });
        }
        if (models.length === 2) {
            return Response.json({ candidates: [{ content: { parts: [{ text: question }] } }] });
        }
        return modelResponse(next);
    });
    const first = response();
    await startInterview({ body: settings }, first);
    assert.equal(first.body.question, question);
    const followUp = response();
    await submitAnswer({ body: { ...settings, currentQuestion: question, answer: turn.answer, questionNumber: 1 } }, followUp);
    assert.equal(followUp.body.type, next.type);
    assert.equal(followUp.body.nextQuestion, next.question);
    const pair = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
    assert.deepEqual(models, [...pair, ...pair]);
    assert.deepEqual(deadlines, ["10", "10", "10", "10"]);
});

test("a prolonged outage stops after one backup request", async t => {
    const ai = t.mock.method(globalThis, "fetch", () =>
        Response.json({ error: { code: 503, message: "Unavailable" } }, { status: 503 }));
    const res = response();
    await startInterview({ body: settings }, res);
    assert.equal(res.code, 503);
    assert.equal(res.body.success, false);
    assert.equal(ai.mock.callCount(), 2);
});

test("follow-up prompts only offer valid actions, retaining topics and recent answers", async t => {
    const prompts = [];
    t.mock.method(globalThis, "fetch", (input, options) => {
        prompts.push(JSON.parse(options.body));
        return modelResponse({ type: "FOLLOW_UP", question: "What changed?" });
    });
    const conversation = [
        { question: "An earlier topic", answer: "x".repeat(500) + "older detail" },
        { question: "Recent topic", answer: "y".repeat(500) + "recent detail" },
        turn,
    ];
    for (const questionNumber of [2, 3]) {
        const res = response();
        await submitAnswer({ body: { ...settings, currentQuestion: "Any examples?", answer: "We worked together.",
            conversation, totalQuestions: 3, questionNumber } }, res);
        assert.equal(res.code, 200);
    }
    const schemas = prompts.map(p => p.generationConfig.responseJsonSchema.properties.type.enum);
    assert.deepEqual(schemas, [["NEXT_QUESTION", "FOLLOW_UP"], ["END_INTERVIEW", "FOLLOW_UP"]]);
    const text = JSON.stringify(prompts[0].contents);
    assert.match(text, /An earlier topic/);
    assert.doesNotMatch(text, /older detail/);
    assert.match(text, /recent detail/);
});

test("scoring recovers from a temporary failure and uses complete answers on both attempts", async t => {
    const models = [];
    const prompts = [];
    const notes = ["Explain the result.", "Show the reasoning.", "Consider a trade-off."];
    const conversation = [
        { ...turn, answer: "x".repeat(500) + " full detail" }, turn, turn,
    ];
    t.mock.method(globalThis, "fetch", (input, options) => {
        const url = typeof input === "string" ? input : input.url || String(input);
        models.push(new URL(url).pathname.split("/").pop().split(":")[0]);
        prompts.push(JSON.parse(options.body).contents);
        if (models.length === 1) return Response.json({ error: { message: "Busy" } }, { status: 503 });
        return modelResponse({ ...evaluation, answerNotes: notes });
    });
    const write = t.mock.method(Interview.collection, "findOneAndUpdate", (filter, update) => update.$setOnInsert);
    const res = response();
    await evaluateInterview({ user, body: { ...settings, totalQuestions: 3, conversation } }, res);
    assert.equal(res.code, 200);
    assert.deepEqual(models, ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]);
    for (const prompt of prompts) assert.match(JSON.stringify(prompt), /full detail/);
    assert.deepEqual([...res.body.result.answerNotes], notes);
    assert.equal(write.mock.callCount(), 1);
});

test("feedback keeps question numbers and follow-ups and drops misaligned notes", async t => {
    const conversation = [
        { ...turn, questionNumber: 1 },
        { question: "What changed?", answer: "Our releases went from monthly to weekly.", questionNumber: 1, followUp: true },
    ];
    const notes = ["Explain the options.", "Explain how this affected customers."];
    const replies = [notes, notes.slice(1), [notes[0], " "]];
    t.mock.method(globalThis, "fetch", () => modelResponse({ ...evaluation, answerNotes: replies.shift() }));
    const records = [];
    t.mock.method(Interview.collection, "findOneAndUpdate", (filter, update) => {
        records.push(update.$setOnInsert);
        return { ...evaluation, conversation: update.$setOnInsert.conversation };
    });
    for (let i = 0; i < 3; i++) {
        const res = response();
        await evaluateInterview({ user, body: { ...settings, totalQuestions: 3, conversation } }, res);
        assert.equal(res.code, 200);
    }
    assert.equal(records[0].totalQuestions, 3);
    assert.equal(records[0].conversation[1].questionNumber, 1);
    assert.equal(records[0].conversation[1].followUp, true);
    assert.deepEqual([...records[0].answerNotes], notes);
    assert.equal(records[1].answerNotes, undefined);
    assert.equal(records[2].answerNotes, undefined);
});

test("oversized answers and transcripts are rejected before generation or storage", async t => {
    const ai = t.mock.method(globalThis, "fetch", () => { throw Error("Unexpected AI request"); });
    for (const conversation of [Array(7).fill(turn), [{ ...turn, answer: "x".repeat(12001) }]]) {
        const res = response();
        await evaluateInterview({ user, body: { ...settings, totalQuestions: 3, conversation } }, res);
        assert.equal(res.code, 400);
    }
    assert.equal(ai.mock.callCount(), 0);
});

test("a retry returns the saved evaluation and an incomplete scorecard is never stored", async t => {
    const replies = [{ overallScore: 800 }, evaluation];
    const ai = t.mock.method(globalThis, "fetch", () => modelResponse(replies.shift()));
    const interviewId = new Types.ObjectId().toString();
    let saved;
    t.mock.method(Interview.collection, "findOne", filter => {
        assert.equal(String(filter.user), user.id);
        assert.equal(String(filter._id), interviewId);
        return saved || null;
    });
    const write = t.mock.method(Interview.collection, "findOneAndUpdate", (filter, update, options) => {
        assert.equal(String(filter.user), user.id);
        assert.equal(String(filter._id), interviewId);
        assert.equal(options.upsert, true);
        assert.equal(update.$setOnInsert.conversation.length, 1);
        saved = Object.fromEntries([...Object.keys(evaluation), "conversation"].map(key => [key, update.$setOnInsert[key]]));
        return saved;
    });
    for (let attempt = 0; attempt < 2; attempt++) {
        const res = response();
        await evaluateInterview({ user, body: { ...settings, interviewId, conversation: [turn] } }, res);
        assert.equal(res.code, 200);
        assert.deepEqual(res.body.result, evaluation);
    }
    assert.equal(ai.mock.callCount(), 2);
    assert.equal(write.mock.callCount(), 1);
});

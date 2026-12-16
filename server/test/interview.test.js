const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Types } = require("mongoose");

process.env.GEMINI_API_KEY = "offline-test";
const {
    startInterview, submitAnswer, evaluateInterview, getInterview, getInterviewHistory,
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
        status(code) { this.code = code; return this; },
        json(body) { this.body = body; return this; },
    };
}

function modelResponse(value) {
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] });
}

test("a resume interview requires a readable PDF before requesting a question", async t => {
    const ai = t.mock.method(globalThis, "fetch", () => { throw Error("Unexpected AI request"); });
    for (const buffer of [null, Buffer.from("A Word document"), Buffer.from("%PDF-unreadable")]) {
        const res = response();
        await startInterview({ body: { ...settings, interviewType: "Resume" }, file: buffer && { buffer } }, res);
        assert.equal(res.code, 400);
    }
    assert.equal(ai.mock.callCount(), 0);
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

test("a rate-limited request returns an actionable response immediately", async t => {
    const ai = t.mock.method(globalThis, "fetch", () => Response.json({ error: { message: "Quota reached" } }, { status: 429 }));
    const res = response();
    await startInterview({ body: settings }, res);
    assert.equal(res.code, 429);
    assert.equal(ai.mock.callCount(), 1);
});

test("a Gemini deadline switches to Flash-Lite for the first question and follow-up", async t => {
    const question = "How did you handle a deadline that your team could not meet?";
    const next = { type: "FOLLOW_UP", question: "What did you tell the customer?" };
    const models = [];
    t.mock.method(globalThis, "fetch", input => {
        const url = typeof input === "string" ? input : input.url || String(input);
        models.push(new URL(url).pathname.split("/").pop().split(":")[0]);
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
    const pair = ["gemini-flash-latest", "gemini-flash-lite-latest"];
    assert.deepEqual(models, [...pair, ...pair]);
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
        return evaluation;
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
        saved = Object.fromEntries(Object.keys(evaluation).map(key => [key, update.$setOnInsert[key]]));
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

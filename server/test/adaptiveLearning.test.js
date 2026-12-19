const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Types } = require("mongoose");
process.env.GEMINI_API_KEY = "offline-test";
const Interview = require("../models/Interview");
const { startInterview, submitAnswer, evaluateInterview, getDashboardAnalytics } =
    require("../controllers/interviewController");
const { learningProfiles, nextLevel, topicScoresFor } = require("../services/adaptiveLearning");

const user = { id: new Types.ObjectId().toString() };
const setup = { interviewType: "Technical", role: "Backend Developer", experience: "Fresher",
    difficulty: "Medium", totalQuestions: 3, adaptive: true };
const question = "How would you design a database index to speed up a query?";
const turn = { question, answer: "Look at the query plan.", difficulty: "Medium", questionNumber: 1, followUp: false };
const assessment = { overallScore: 72, technicalScore: 75, problemSolvingScore: 71, communicationScore: 85,
    confidenceScore: 80, strengths: ["Clear", "Concise", "Specific"], improvements: ["Give an example", "Quantify", "Test"],
    feedback: "Try one more example." };
const report = { ...setup, ...assessment, topicScores: [{ topic: "Databases", score: 48, questionNumber: 1 }] };

function response() {
    return { code: 200,
        status(code) { this.code = code; return this; },
        json(data) { this.body = data; return this; },
    };
}

function mockAI(t, ...replies) {
    const calls = [];
    t.mock.method(globalThis, "fetch", (_, options) => {
        calls.push(JSON.parse(options.body));
        const value = replies.shift();
        const text = typeof value === "string" ? value : JSON.stringify(value);
        return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
    });
    return calls;
}

test("profiles use the last five reports per group, keep zeros and only average tested skills", () => {
    const [backend, frontend, hr] = learningProfiles([
        report, { ...report, role: "Frontend Developer", topicScores: [] },
        { ...assessment, interviewType: "HR", technicalScore: 0 },
        { ...report, topicScores: [{ topic: "Databases", score: 32 }] },
        ...Array(3).fill({ ...report, topicScores: [] }),
        { ...report, topicScores: [{ topic: "Databases", score: 100 }] },
    ]);
    assert.equal(backend.count, 5);
    assert.equal(backend.focus, "Databases");
    assert.deepEqual(backend.skills[0], { name: "Databases", score: 40, change: 16, count: 2 });
    assert.equal(frontend.focus, "Problem solving");
    assert.equal(frontend.skills.length, 4);
    assert.equal(hr.focus, "Relevance");
    assert.equal(hr.skills[0].score, 0);
    assert.equal(hr.skills[0].change, null);
    assert.deepEqual(learningProfiles([]), []);
});

test("dashboard matches the account before computing profiles and does not send transcripts", async t => {
    const history = [{ ...report, conversation: [turn], resumeText: "private" }];
    t.mock.method(Interview.collection, "aggregate", pipeline => {
        assert.equal(String(pipeline[0].$match.user), user.id);
        const facet = pipeline.find(stage => stage.$facet).$facet;
        assert.equal(facet.learning[1].$project.topicScores, 1);
        assert.equal(facet.learning[1].$project.conversation, undefined);
        return { toArray: async () => [{ stats: [], recentInterviews: [], learning: history }] };
    });
    const res = response();
    await getDashboardAnalytics({ user }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.learning[0].focus, "Databases");
    assert.doesNotMatch(JSON.stringify(res.body.learning), /private|query plan/);
});

test("adaptive start gets account and role specific scores, without replaying past answers", async t => {
    const find = t.mock.method(Interview.collection, "find", (filter, options) => {
        assert.equal(String(filter.user), user.id);
        assert.equal(filter.role, setup.role);
        assert.equal(filter.interviewType, setup.interviewType);
        assert.equal(options.limit, 5);
        assert.equal(options.projection.conversation, undefined);
        return { toArray: async () => [{ ...report, conversation: [turn] }] };
    });
    const calls = mockAI(t, question, question);
    const res = response();
    await startInterview({ user, body: { ...setup, adaptive: "true", focus: "Debugging" } }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.focus, "Databases");
    assert.equal(res.body.adaptive, true);
    assert.match(JSON.stringify(calls[0].contents), /Practice focus is Databases/);
    assert.doesNotMatch(JSON.stringify(calls[0].contents), /Look at the query plan/);
    await startInterview({ user, body: { ...setup, adaptive: false } }, res);
    assert.equal(find.mock.callCount(), 1);
    assert.equal(res.body.adaptive, undefined);
    assert.doesNotMatch(JSON.stringify(calls[1].contents), /Practice focus/);
});

test("first adaptive interview still works without any completed scores", async t => {
    t.mock.method(Interview.collection, "find", () => ({ toArray: async () => [] }));
    mockAI(t, question);
    const res = response();
    await startInterview({ user, body: setup }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.adaptive, true);
    assert.equal(res.body.focus, undefined);
});

test("difficulty changes by one step only on a new question and stays in bounds", async t => {
    const action = { type: "NEXT_QUESTION", question };
    const calls = mockAI(t, { type: "FOLLOW_UP", question, rating: "developing" },
        ...["strong", "developing", "steady"].map(rating => ({ ...action, rating })), action);
    for (const [index, level] of [undefined, "Hard", "Easy", "Medium", undefined].entries()) {
        const res = response();
        await submitAnswer({ user, body: { ...setup, adaptive: index !== 4, focus: "Databases",
            currentQuestion: question, answer: turn.answer, questionNumber: 1, followUp: index === 1 } }, res);
        assert.equal(res.code, 200);
        assert.equal(res.body.nextDifficulty, level);
    }
    assert.equal(calls.length, 5);
    assert.match(JSON.stringify(calls[1].contents), /Practice focus is Databases/);
    assert.equal(calls[4].generationConfig.responseJsonSchema.properties.rating, undefined);
    assert.equal(nextLevel("Easy", "developing"), "Easy");
    assert.equal(nextLevel("Hard", "strong"), "Hard");
});

test("adaptive Algorithms transitions retain both runnable samples", async t => {
    const problem = { type: "NEXT_QUESTION", rating: "developing",
        question: "Given a nonempty list of integers, find and return the largest integer present in that list.",
        samples: [{ inputJson: "[1,4]", expectedJson: "4" }, { inputJson: "[-1]", expectedJson: "-1" }] };
    const calls = mockAI(t, problem);
    const res = response();
    await submitAnswer({ user, body: { ...setup, role: "", interviewType: "DSA", focus: "Arrays",
        currentQuestion: question, answer: "I am unsure.", questionNumber: 1 } }, res);
    assert.equal(res.body.nextDifficulty, "Easy");
    assert.deepEqual(res.body.samples, [{ input: [1,4], expected: 4 }, { input: [-1], expected: -1 }]);
    assert.equal(calls.length, 1);
});

test("unknown focus, difficulty and malformed adaptive settings are rejected before generation", async t => {
    const calls = mockAI(t);
    for (const changes of [{ focus: "Arrays" }, { focus: {} }, { difficulty: "Unknown" }, { adaptive: "yes" }]) {
        const res = response();
        await submitAnswer({ user, body: { ...setup, ...changes, currentQuestion: question,
            answer: turn.answer, questionNumber: 1 } }, res);
        assert.equal(res.code, 400);
    }
    assert.equal(calls.length, 0);
});

test("evaluation persists the level path and only supported topic scores with evidence", async t => {
    const valid = report.topicScores[0];
    const invalid = [{ ...valid, score: 88 }, { topic: "Arrays", score: 12, questionNumber: 1 },
        { topic: "Networking", score: -1, questionNumber: 1 }, { topic: "Testing", score: 70, questionNumber: 3 }];
    const calls = mockAI(t, { ...assessment, topicScores: [valid, ...invalid] });
    let saved;
    t.mock.method(Interview.collection, "findOneAndUpdate", (_, update) => {
        saved = update.$setOnInsert;
        return saved;
    });
    const res = response();
    const conversation = [turn, { ...turn, followUp: true }, { ...turn, difficulty: "Hard", questionNumber: 2 }];
    await evaluateInterview({ user, body: { ...setup, conversation, focus: "Databases" } }, res);
    assert.equal(res.code, 200);
    assert.equal(saved.adaptive, true);
    assert.equal(saved.focus, "Databases");
    assert.deepEqual(saved.conversation.map(item => item.difficulty), ["Medium", "Medium", "Hard"]);
    assert.deepEqual(JSON.parse(JSON.stringify(saved.topicScores)), [valid]);
    assert.match(JSON.stringify(calls[0].contents), /Question 2 at Hard/);
    assert.deepEqual(topicScoresFor("Technical", [valid], [{ ...turn, followUp: true }]), []);
    assert.deepEqual(topicScoresFor("Technical", undefined, [turn]), []);
});

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Types } = require("mongoose");
process.env.GEMINI_API_KEY = "offline-test";
const Interview = require("../models/Interview");
const { companies, companyInstruction } = require("../services/companyPractice");
const { startInterview, submitAnswer, evaluateInterview, getInterviewHistory, getDashboardAnalytics } =
    require("../controllers/interviewController");

const user = { id: new Types.ObjectId().toString() };
const setup = { company: "Amazon", role: "Software Development Engineer", interviewType: "Technical",
    experience: "Fresher", difficulty: "Medium", totalQuestions: 3 };
const turn = { question: "How would you keep a checkout service working when demand increases suddenly?",
    answer: "I would buffer writes and monitor processing time.", questionNumber: 1, difficulty: "Medium" };
const report = { overallScore: 74, technicalScore: 75, problemSolvingScore: 76, communicationScore: 70,
    confidenceScore: 80, strengths: ["Clear", "Concise", "Specific"], improvements: ["Measure", "Quantify", "Test"],
    feedback: "Explain the decision.", companyNote: "Put a bound on the wait time customers experience." };

function response() {
    return { code: 200,
        status(code) { this.code = code; return this; },
        json(data) { this.body = data; return this; },
    };
}

function mockAI(t, ...answers) {
    const calls = [];
    t.mock.method(globalThis, "fetch", (_, options) => {
        const { contents, generationConfig } = JSON.parse(options.body);
        calls.push({ prompt: JSON.stringify(contents), config: generationConfig });
        const answer = answers.shift();
        const text = typeof answer === "string" ? answer : JSON.stringify(answer);
        return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
    });
    return calls;
}

test("seven practice profiles cover every format with distinct instructions", () => {
    assert.deepEqual(companies, ["TCS", "Infosys", "Accenture", "Cognizant", "Amazon", "Microsoft", "Google"]);
    for (const company of companies) {
        const themes = ["Technical", "DSA", "Resume", "HR"].map(format => companyInstruction(company, format));
        assert.equal(new Set(themes).size, 4);
        assert.ok(themes.every(theme => theme.includes(company) && !theme.includes("undefined")));
    }
    assert.equal(companyInstruction("", "HR"), "");
});

test("the same employer guides adaptive questions, follow-ups and the saved coaching note", async t => {
    const calls = mockAI(t, turn.question, { type: "FOLLOW_UP", question: "How would you test that?", rating: "steady" }, report);
    const start = response();
    const settings = { ...setup, adaptive: true };
    t.mock.method(Interview.collection, "find", () => ({ toArray: async () => [{ ...setup, ...report }] }));
    await startInterview({ user, body: settings }, start);
    assert.equal(start.body.company, setup.company);
    assert.equal(start.body.focus, "Communication");
    const answer = response();
    await submitAnswer({ user, body: { ...settings, focus: start.body.focus, currentQuestion: turn.question,
        answer: turn.answer, questionNumber: 1 } }, answer);
    assert.equal(answer.body.type, "FOLLOW_UP");
    let saved;
    t.mock.method(Interview.collection, "findOneAndUpdate", (_, update, options) => {
        assert.equal(options.projection.companyNote, 1);
        saved = update.$setOnInsert;
        return saved;
    });
    const result = response();
    await evaluateInterview({ user, body: { ...settings, focus: start.body.focus, conversation: [turn] } }, result);
    assert.equal(result.code, 200);
    assert.equal(saved.company, setup.company);
    assert.equal(saved.companyNote, report.companyNote);
    assert.equal(calls.length, 3);
    for (const { prompt } of calls) {
        assert.match(prompt, /Independent Amazon practice/);
        assert.match(prompt, /customer-facing service/);
        assert.match(prompt, /Software Development Engineer/);
        assert.match(prompt, /Communication/);
    }
    assert.ok(calls[2].config.responseJsonSchema.required.includes("companyNote"));
});

test("company coding tasks keep both sample tests and generic reports have no employer metadata", async t => {
    const question = "Given an array of document IDs, return the first ID seen twice or null if all IDs are distinct.";
    const samples = [{ inputJson: "[1,1]", expectedJson: "1" }, { inputJson: "[2]", expectedJson: "null" }];
    const calls = mockAI(t, { question, samples }, report);
    const start = response();
    await startInterview({ user, body: { ...setup, company: "Microsoft", interviewType: "DSA" } }, start);
    assert.equal(start.body.samples.length, 2);
    assert.match(calls[0].prompt, /edit histories/);
    assert.match(calls[0].prompt, /Software Development Engineer/);
    t.mock.method(Interview.collection, "findOneAndUpdate", (_, update) => update.$setOnInsert);
    const res = response();
    await evaluateInterview({ user, body: { ...setup, company: "", conversation: [turn] } }, res);
    assert.equal(res.code, 200);
    assert.equal(res.body.result.company, undefined);
    assert.equal(res.body.result.companyNote, undefined);
    assert.equal(calls[1].config.responseJsonSchema.properties.companyNote, undefined);
    assert.doesNotMatch(calls[1].prompt, /Independent Amazon practice/);
});

test("unknown or malformed companies never enter prompts or saved interviews", async t => {
    const calls = mockAI(t);
    for (const company of ["Unknown", "__proto__", "constructor", ["TCS"], {}, null]) {
        for (const handler of [startInterview, submitAnswer, evaluateInterview]) {
            const res = response();
            const body = { ...setup, company, currentQuestion: turn.question, answer: turn.answer,
                questionNumber: 1, conversation: [turn] };
            await handler({ user, body }, res);
            assert.equal(res.code, 400);
        }
    }
    assert.equal(calls.length, 0);
});

test("company names are searchable and available on history and journal summaries", async t => {
    t.mock.method(Interview.collection, "find", (filter, options) => {
        assert.equal(String(filter.user), user.id);
        assert.ok(filter.$or.some(condition => condition.company?.test("Cognizant")));
        assert.equal(options.projection.company, 1);
        return { toArray: async () => [] };
    });
    t.mock.method(Interview.collection, "countDocuments", () => 0);
    const history = response();
    await getInterviewHistory({ user, query: { page: "1", q: "cognizant" } }, history);
    assert.equal(history.code, 200);
    t.mock.method(Interview.collection, "aggregate", pipeline => {
        const facet = pipeline.find(stage => stage.$facet).$facet;
        assert.equal(facet.recentInterviews[1].$project.company, 1);
        return { toArray: async () => [{ stats: [], recentInterviews: [], learning: [] }] };
    });
    const dashboard = response();
    await getDashboardAnalytics({ user }, dashboard);
    assert.equal(dashboard.code, 200);
});

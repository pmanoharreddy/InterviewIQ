const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const express = require("express");
const jwt = require("jsonwebtoken");
const { Types } = require("mongoose");
const Assessment = require("../models/Assessment");
const { companies } = require("../services/companyPractice");
const { bank, sets } = require("../services/assessmentBank");
const { start, detail, readAnswers, grade } = require("../services/assessment");

test("each preset has distinct timed sets and the server controls the problems and deadline", () => {
    assert.deepEqual(Object.keys(sets), ["General", ...companies]);
    for (const minutes of [30, 60, 90]) {
        const lists = new Set();
        for (const company of Object.keys(sets)) {
            const a = start("me", { company, minutes, deadline: 0, problems: ["made-up"] });
            assert.equal(a.deadline - a.startedAt, minutes * 60000);
            assert.equal(a.problems.length, minutes / 30 + 1);
            assert.equal(a.answers.length, a.problems.length);
            assert.equal(new Set(a.problems).size, a.problems.length);
            assert.ok(a.problems.every(id => bank[id]));
            lists.add(a.problems.join());
        }
        assert.equal(lists.size, Object.keys(sets).length);
    }
    assert.equal(start("me", { company: "General", minutes: 15 }), null);
    assert.equal(start("me", { company: "__proto__", minutes: 60 }), null);
    assert.equal(start("me", { company: ["Google"], minutes: 60 }), null);
});

test("independent reference solutions check every sample and hidden result", () => {
    const sum = a => a.reduce((x, y) => x + y, 0);
    const subarrays = a => Array.from(a, (_, i) =>
        Array.from(a.slice(i), (_, j) => a.slice(i, i + j + 1))).flat();
    const solutions = {
        ledger: a => Math.max(0, ...a.map((_, i) => -sum(a.slice(0, i + 1)))),
        records: a => a.filter((x, i) => i === a.lastIndexOf(x)),
        rooms: a => Math.max(0, ...a.map(([t]) => a.filter(([s, e]) => s <= t && t < e).length)),
        outage: a => Math.max(0, ...subarrays(a).filter(xs => sum(xs) <= 1).map(xs => xs.length)),
        dispatch: a => Math.min(sum(a), ...a.map((_, i) => Math.max(sum(a.slice(0, i)), sum(a.slice(i))))),
        edits: s => [...s].reduce((text, c) => c === "#" ? text.slice(0, -1) : text + c, ""),
        query: s => Math.max(0, ...subarrays(s).filter(xs => new Set(xs).size === xs.length).map(xs => xs.length)),
        batches: a => subarrays(a).filter(xs => !sum(xs)).length,
        queue: a => a.map((v, i) => a.slice(i + 1).findIndex(n => n > v) + 1),
        route: grid => {
            function cost(r, c) {
                if (!r && !c) return grid[r][c];
                return grid[r][c] + Math.min(r ? cost(r - 1, c) : Infinity, c ? cost(r, c - 1) : Infinity);
            }
            return cost(grid.length - 1, grid[0].length - 1);
        },
    };
    for (const [id, { cases, hidden }] of Object.entries(bank)) {
        assert.equal(cases.length, 2);
        assert.equal(hidden.length, 4);
        assert.equal(new Set([...cases, ...hidden].map(t => JSON.stringify(t.input))).size, 6);
        for (const t of [...cases, ...hidden]) assert.deepEqual(solutions[id](t.input), t.expected, id);
    }
});

test("drafts whitelist fields and protect the key across editing, locking and grading", () => {
    const a = start("me", { minutes: 30, company: "General" });
    a.state = "active";
    const answer = { language: "java", java: "source", flagged: true };
    assert.deepEqual(readAnswers([{ ...answer, score: 100, input: "private" }], 1), [answer]);
    assert.equal(readAnswers([{ ...answer, java: "a".repeat(12001) }], 1), null);
    assert.equal(readAnswers([{ language: "shell" }], 1), null);
    assert.equal(readAnswers([], 1), null);
    a.answers[0] = answer;
    const shown = detail(a).problems[0];
    assert.deepEqual(Object.keys(shown).sort(), ["cases", "description", "hiddenCount", "parameter", "title"]);
    assert.equal(grade(a, []), null);
    a.state = "locked";
    const tests = a.problems.map(id => [...bank[id].cases, ...bank[id].hidden].map(t => t.expected));
    assert.equal(grade(a, [[], []]), null);
    assert.equal(grade(a, tests).score, 50); // unanswered second question
    assert.deepEqual(detail(a).problems[0].inputs, bank.ledger.hidden.map(t => t.input));
    tests[0][1] = null;
    tests[0][2] = "0";
    const result = grade(a, tests);
    assert.equal(result.score, 33);
    assert.deepEqual(result.marks[0], { samples: 1, hidden: 3, failedToRun: false });
    Object.assign(a, result, { state: "graded" });
    const report = detail(a).problems[0];
    for (const field of ["inputs", "hidden"]) assert.equal(report[field], undefined);
    assert.ok(report.hint);
});

test("authenticated routes prevent stale and late edits, cross-account reads, early grading and resubmission", async t => {
    process.env.JWT_SECRET = "assessment-unit-test-only";
    const id = new Types.ObjectId();
    const user = new Types.ObjectId();
    const stored = new Assessment({ ...start(user, { minutes: 30, company: "General" }), _id: id }).toObject();
    const db = Assessment.collection;
    const owner = filter => filter.user.equals(user) && (!filter._id || filter._id.equals(id));
    t.mock.method(db, "findOne", async filter => owner(filter) ? { ...stored } : null);
    t.mock.method(db, "updateMany", async (filter, update) => {
        if (owner(filter) && stored.state === filter.state && stored.deadline <= filter.deadline.$lte) {
            Object.assign(stored, update.$set);
        }
    });
    t.mock.method(db, "findOneAndUpdate", async (filter, update) => {
        assert.ok(owner(filter));
        if (filter.state !== stored.state) return null;
        if (filter.state === "active") {
            assert.ok(filter.deadline.$gt instanceof Date);
            if (filter.revision !== stored.revision || stored.deadline <= filter.deadline.$gt) return null;
            stored.revision += update.$inc.revision;
            // Mirror BSON round-tripping Mongoose subdocuments into lean objects.
            update.$set.answers = JSON.parse(JSON.stringify(update.$set.answers));
        }
        return { ...Object.assign(stored, update.$set) };
    });
    const app = express();
    app.use(express.json(), require("cookie-parser")(), require("../routes/assessmentRoutes"));
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server.close());
    async function request(method, suffix = "", body, account = user) {
        const token = account && jwt.sign({ id: account.toString() }, process.env.JWT_SECRET);
        return fetch("http://127.0.0.1:" + server.address().port + "/" + id + suffix, {
            method, headers: { cookie: token ? "token=" + token : "", "content-type": "application/json" },
            body: JSON.stringify(body),
        });
    }
    assert.equal((await request("GET", "", undefined, null)).status, 401);
    assert.equal((await request("GET", "", undefined, new Types.ObjectId())).status, 404);
    assert.equal((await request("POST", "/grade", {})).status, 409);
    const answers = [{ language: "javascript", javascript: "saved" }, { language: "java" }];
    const patch = await request("PATCH", "", { revision: 0, answers });
    assert.equal((await patch.json()).revision, 1);
    assert.equal((await request("PATCH", "", { revision: 0, answers })).status, 200);
    answers[0].javascript = "stale";
    assert.equal((await request("PATCH", "", { revision: 0, answers })).status, 409);
    stored.deadline = new Date(Date.now() - 1);
    const expired = await (await request("POST", "/submit", { revision: 1, answers })).json();
    assert.equal(expired.state, "locked");
    assert.ok(expired.timedOut);
    assert.equal(expired.answers[0].javascript, "saved");
    const result = await (await request("POST", "/grade", { score: 100, outputs: [[4, 0, 0, 8, 10, 0], null] })).json();
    assert.equal(result.score, 50);
    const duplicate = await (await request("POST", "/grade", { outputs: [null, null] })).json();
    assert.equal(duplicate.score, 50);
});

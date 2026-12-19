const { isDeepStrictEqual } = require("node:util");
const { bank, sets } = require("./assessmentBank");

const languages = ["javascript", "python", "java"];
const durations = new Map([[30, 2], [60, 3], [90, 4]]);

function start(user, { company, minutes } = {}, now = new Date()) {
    if (typeof company !== "string" || !Object.hasOwn(sets, company) || !durations.has(minutes)) return null;
    const problems = sets[company].slice(0, durations.get(minutes));
    return {
        user, company, minutes, problems, startedAt: now,
        deadline: new Date(now.getTime() + minutes * 60000),
        answers: problems.map(() => ({ language: "javascript", flagged: false })),
    };
}

function readAnswers(answers, count) {
    if (!Array.isArray(answers) || answers.length !== count) return null;
    const drafts = [];
    for (const item of answers) {
        if (!languages.includes(item?.language)) return null;
        const draft = { language: item.language, flagged: item.flagged === true };
        for (const language of languages) {
            const source = item[language];
            if (source === undefined) continue;
            if (typeof source !== "string" || source.length > 12000) return null;
            draft[language] = source;
        }
        drafts.push(draft);
    }
    return drafts;
}

function summary(a) {
    return {
        id: a._id, company: a.company, minutes: a.minutes, count: a.problems.length,
        startedAt: a.startedAt, deadline: a.deadline, state: a.state, score: a.score,
        submittedAt: a.submittedAt || (a.state === "active" ? null : a.deadline),
        timedOut: a.state !== "active" && !a.submittedAt,
    };
}

// Whitelist public fields. Locked inputs go only to the browser runner, never
// to the editable workspace. The answer key stays here even after grading.
function detail(a) {
    const problems = a.problems.map((id, index) => {
        const { title, parameter, description, cases, hidden, hint } = bank[id];
        const problem = { title, parameter, description, cases, hiddenCount: hidden.length };
        if (a.state === "locked") problem.inputs = hidden.map(test => test.input);
        if (a.state === "graded") Object.assign(problem, { hint, mark: a.marks[index] });
        return problem;
    });
    return { ...summary(a), problems, answers: a.answers, revision: a.revision, serverNow: Date.now() };
}

// Practice scoring only. Never evaluate submitted source on the API host or
// accept client pass counts. A failed case is represented by a null output.
function grade(a, outputs) {
    if (a.state !== "locked" || !Array.isArray(outputs) || outputs.length !== a.problems.length) return null;
    const marks = [];
    let passed = 0;
    let total = 0;
    for (const [index, id] of a.problems.entries()) {
        const { cases, hidden } = bank[id];
        const size = cases.length + hidden.length;
        const answer = a.answers[index];
        const result = outputs[index];
        const attempted = Boolean(answer[answer.language]?.trim());
        total += size;
        const mark = { samples: 0, hidden: 0, failedToRun: false };
        if (attempted && result !== null) {
            if (!Array.isArray(result) || result.length !== size) return null;
            const matches = (test, i) => isDeepStrictEqual(result[i], test.expected);
            mark.samples = cases.filter(matches).length;
            mark.hidden = hidden.filter((test, i) => matches(test, i + cases.length)).length;
            mark.failedToRun = result.every(output => output === null);
            passed += mark.samples + mark.hidden;
        } else {
            mark.failedToRun = attempted;
        }
        marks.push(mark);
    }
    return { marks, score: Math.round(100 * passed / total) };
}

module.exports = { start, readAnswers, summary, detail, grade };

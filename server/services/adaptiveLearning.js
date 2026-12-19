// Use a bounded vocabulary so reports can be compared across interviews.
// The model never supplies a free-text instruction for a later interview.
const topics = {
    DSA: ["Arrays", "Strings", "Hash maps", "Stacks and queues", "Linked lists", "Trees", "Graphs",
        "Heaps", "Binary search", "Sorting", "Two pointers", "Sliding windows", "Dynamic programming",
        "Recursion", "Greedy algorithms", "Time complexity", "Space complexity", "Edge cases"],
    Technical: ["Databases", "Networking", "Operating systems", "Object-oriented design", "System design",
        "APIs", "Testing", "Debugging", "Performance", "Web fundamentals", "Deployment", "Data modeling"],
    HR: ["Teamwork", "Conflict resolution", "Ownership", "Prioritization", "Adaptability", "STAR structure", "Impact"],
    Resume: ["Project architecture", "Design trade-offs", "Personal contribution", "Project impact", "Technical depth"],
};
const levels = ["Easy", "Medium", "Hard"];
const ratings = ["developing", "steady", "strong"];

// Give the question writer concrete ways to target a concept without
// naming the technique in the problem or forcing it onto an unrelated task.
const codingPatterns = {
    "Hash maps": "frequency counting, finding duplicated keys or matching records by ID",
    "Stacks and queues": "nested delimiters, undo history or processing arrivals in order",
    "Two pointers": "merging sorted sequences or comparing a sequence from both ends",
    "Sliding windows": "a contiguous range with a fixed size or a bound on distinct values",
    "Binary search": "a boundary in sorted data or the first feasible threshold",
    "Heaps": "maintaining a running top K or merging sorted streams",
    "Dynamic programming": "counting paths or optimizing choices with overlapping subproblems",
};

function dimensions(format) {
    return {
        technicalScore: format === "HR" ? "Relevance" : "Technical knowledge",
        problemSolvingScore: "Problem solving",
        communicationScore: "Communication",
        confidenceScore: "Confidence",
    };
}

function validFocus(format, focus) {
    return focus == null || focus === "" ||
        topics[format].includes(focus) || Object.values(dimensions(format)).includes(focus);
}

function validScore(score) {
    return Number.isInteger(score) && score >= 0 && score <= 100;
}

// A topic needs an actual supporting main question. Missing or malformed
// topic annotations must not prevent the rest of the report from being saved.
function topicScoresFor(format, annotations, turns) {
    if (!Array.isArray(annotations)) return [];
    const asked = new Set(turns.filter(turn => !turn.followUp).map(turn => turn.questionNumber));
    const seen = new Set();
    const scores = [];
    for (const entry of annotations) {
        if (!entry || !topics[format].includes(entry.topic) || seen.has(entry.topic) ||
            !validScore(entry.score) || !Number.isInteger(entry.questionNumber) ||
            entry.questionNumber < 1 || !asked.has(entry.questionNumber)) continue;
        seen.add(entry.topic);
        scores.push({ topic: entry.topic, score: entry.score, questionNumber: entry.questionNumber });
        if (scores.length === 5) break;
    }
    return scores;
}

const reportFields = "interviewType role experience difficulty technicalScore problemSolvingScore communicationScore confidenceScore topicScores";
const windowSize = 5;

// Input is newest first. Each skill contributes at most one score per report.
// Don't interpret an untested topic as a zero.
function learningProfiles(reports) {
    const groups = new Map();
    for (const report of reports) {
        const { interviewType, experience, difficulty } = report;
        if (!Object.hasOwn(topics, interviewType)) continue;
        const role = interviewType === "Technical" ? report.role : "";
        const key = JSON.stringify([interviewType, role]);
        if (!groups.has(key)) {
            groups.set(key, { interviewType, role, experience, difficulty, count: 0, history: new Map() });
        }
        const group = groups.get(key);
        if (group.count >= windowSize) continue;
        group.count++;
        const scores = new Map();
        for (const { topic, score } of report.topicScores || []) {
            if (topics[interviewType].includes(topic) && validScore(score)) scores.set(topic, score);
        }
        for (const [field, name] of Object.entries(dimensions(interviewType))) {
            if (validScore(report[field])) scores.set(name, report[field]);
        }
        for (const [name, score] of scores) {
            if (!group.history.has(name)) group.history.set(name, []);
            group.history.get(name).push(score);
        }
    }

    const profiles = [];
    for (const { history, ...group } of groups.values()) {
        const skills = Array.from(history, ([name, values]) => ({
            name,
            score: Math.round(values.reduce((sum, value) => sum + value, 0) / values.length),
            count: values.length,
            change: values.length > 1 ? values[0] - values[1] : null,
        })).sort((a, b) => a.score - b.score || b.count - a.count);
        if (skills.length) profiles.push({ ...group, skills, focus: skills[0].name });
    }
    return profiles;
}

function nextLevel(level, rating) {
    const offset = rating === "strong" ? 1 : rating === "developing" ? -1 : 0;
    return levels[Math.max(0, Math.min(levels.length - 1, levels.indexOf(level) + offset))];
}

function focusInstruction(focus, coding) {
    if (!focus) return "";
    const emphasis = {
        "Technical knowledge": "test understanding of the underlying concept",
        "Problem solving": "ask for reasoning about a concrete constraint or trade-off",
        Communication: "invite a clear explanation of the reasoning and result",
        Confidence: "ask the candidate to justify a choice with evidence, without judging personality",
        Relevance: "ask for a specific example and the candidate's own actions",
    };
    const goal = Object.hasOwn(emphasis, focus) ? emphasis[focus]
        : `make ${focus} central to each new task. Vary the scenario while testing this same skill`;
    const pattern = Object.hasOwn(codingPatterns, focus) ? " Draw the task from " + codingPatterns[focus] + "." : "";
    const constraints = coding
        ? pattern + " Choose a problem naturally solved using this skill. Describe only the input, goal and return value. Never prescribe a technique or name the data structure to use. Probe reasoning in follow-ups."
        : "";
    return `Practice focus is ${focus}. Within this format, ${goal}.${constraints} Keep the focus implicit and never mention prior scores.`;
}

function adaptiveInstruction(level, focus, coding) {
    return `${focusInstruction(focus, coding)}
Assess this main answer and its follow-up together when present. Return rating using the rules below.
For NEXT_QUESTION use the level mapped to that rating. Easy tests a single basic concept, Medium combines steps, Hard adds a challenging constraint.
- developing (incorrect, missing key steps or unable to answer) -> ${nextLevel(level, "developing")}
- steady (partly correct with smaller gaps) -> ${level}
- strong (correct, well reasoned and complete) -> ${nextLevel(level, "strong")}
Keep FOLLOW_UP on the same problem at the current level. Never use length alone to decide difficulty.
${focus ? "Before returning a new question, verify it directly practices " + focus + " at the chosen level." : ""}
Do not mention rating, difficulty or scores in the question.`;
}

module.exports = { topics, levels, ratings, validFocus, topicScoresFor, reportFields, windowSize,
    learningProfiles, nextLevel, focusInstruction, adaptiveInstruction };

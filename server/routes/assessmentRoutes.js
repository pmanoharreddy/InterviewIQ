const express = require("express");
const { isObjectIdOrHexString } = require("mongoose");
const { isDeepStrictEqual } = require("node:util");
const auth = require("../middleware/authMiddleware");
const Assessment = require("../models/Assessment");
const { start, readAnswers, summary, detail, grade } = require("../services/assessment");

const router = express.Router();
router.use(auth, (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});

function unavailable(res) {
    return res.status(404).json({ code: "ASSESSMENT_NOT_FOUND", message: "This assessment is no longer available." });
}

// Deadlines are enforced on every write, even if the tab is closed. Mark
// expired attempts on access so a sleeping server needs no scheduled job.
async function closeExpired(user) {
    await Assessment.updateMany({ user, state: "active", deadline: { $lte: new Date() } },
        { $set: { state: "locked" } });
}

router.get("/", async (req, res) => {
    const user = req.user.id;
    const filter = { user };
    const { before } = req.query;
    // Keep the next page stable when an attempt on this page is deleted.
    if (before !== undefined) {
        const cursor = typeof before === "string" && /^(\d{1,13})-([a-f\d]{24})$/i.exec(before);
        if (!cursor) return res.status(400).json({ message: "Invalid assessment cursor." });
        const startedAt = new Date(Number(cursor[1]));
        filter.$or = [{ startedAt: { $lt: startedAt } }, { startedAt, _id: { $lt: cursor[2] } }];
    }
    await closeExpired(user);
    const attempts = await Assessment.find(filter).select("-answers -marks").sort({ startedAt: -1, _id: -1 }).limit(21).lean();
    const next = attempts.length > 20 ? attempts[19].startedAt.getTime() + "-" + attempts[19]._id : null;
    res.json({ attempts: attempts.slice(0, 20).map(summary), next });
});

router.post("/", async (req, res) => {
    const user = req.user.id;
    await closeExpired(user);
    const options = start(user, req.body || {});
    if (!options) return res.status(400).json({ message: "Choose a listed preset and duration." });
    try {
        const attempt = await Assessment.create(options);
        res.status(201).json(summary(attempt));
    } catch (error) {
        if (error.code !== 11000) throw error;
        const existing = await Assessment.findOne({ user, state: "active" }).lean();
        if (!existing) return res.status(409).json({ message: "Your active attempt changed. Please start again." });
        res.status(200).json(summary(existing));
    }
});

router.use("/:id", (req, res, next) => {
    if (!isObjectIdOrHexString(req.params.id)) return unavailable(res);
    req.owner = { _id: req.params.id, user: req.user.id };
    next();
});

router.delete("/:id", async (req, res) => {
    const result = await Assessment.deleteOne(req.owner);
    if (!result.deletedCount) return unavailable(res);
    res.json({ success: true });
});

router.use("/:id", async (req, res, next) => {
    const attempt = await Assessment.findOne(req.owner).lean();
    if (!attempt) return unavailable(res);
    req.attempt = attempt;
    if (attempt.state === "active" && attempt.deadline <= new Date()) {
        await closeExpired(req.user.id);
        req.attempt = await Assessment.findOne(req.owner).lean();
        if (!req.attempt) return unavailable(res);
    }
    next();
});

router.get("/:id", (req, res) => res.json(detail(req.attempt)));

async function write(req, res) {
    const attempt = req.attempt;
    if (attempt.state !== "active") return res.json(detail(attempt));
    const revision = req.body?.revision;
    const answers = readAnswers(req.body?.answers, attempt.problems.length);
    if (!Number.isSafeInteger(revision) || revision < 0 || !answers) {
        return res.status(400).json({ message: "Use a supported language and at most 12,000 characters per solution." });
    }
    const now = new Date();
    const changes = { answers };
    if (req.method === "POST") Object.assign(changes, { state: "locked", submittedAt: now });
    const saved = await Assessment.findOneAndUpdate(
        { ...req.owner, state: "active", deadline: { $gt: now }, revision },
        { $set: changes, $inc: { revision: 1 } },
        { returnDocument: "after" }
    ).lean();
    if (saved) return res.json(saved.state === "active" ? { revision: saved.revision } : detail(saved));

    await closeExpired(req.user.id);
    const current = await Assessment.findOne(req.owner).lean();
    if (!current) return unavailable(res);
    if (current.state !== "active") return res.json(detail(current));
    // A retry after a lost response may already be saved.
    if (req.method === "PATCH" && isDeepStrictEqual(current.answers, answers)) {
        return res.json({ revision: current.revision });
    }
    res.status(409).json({ message: "This assessment changed in another tab. Copy any unsaved code, then reload." });
}

router.patch("/:id", write);
router.post("/:id/submit", write);

router.post("/:id/grade", async (req, res) => {
    if (req.attempt.state === "graded") return res.json(detail(req.attempt));
    if (req.attempt.state !== "locked") return res.status(409).json({ message: "Submit your assessment first." });
    const report = grade(req.attempt, req.body?.outputs);
    if (!report) return res.status(400).json({ message: "Incomplete test results. Retry grading." });
    const saved = await Assessment.findOneAndUpdate(
        { ...req.owner, state: "locked" }, { $set: { state: "graded", ...report } },
        { returnDocument: "after" }
    ).lean();
    const current = saved || await Assessment.findOne(req.owner).lean();
    if (!current) return unavailable(res);
    res.json(detail(current));
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error("Assessment request failed", error.name);
    const action = req.method === "DELETE" ? "confirm deletion of" : "save or load";
    res.status(500).json({ message: "Couldn’t " + action + " this assessment. Please try again." });
});

module.exports = router;

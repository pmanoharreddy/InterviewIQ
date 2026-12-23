const {
    generateInterviewQuestion,
    generateFollowUpQuestion,
    generateInterviewEvaluation
} = require("../services/geminiService");
const Interview = require("../models/Interview");
const pdf = require("pdf-parse");
const { Types } = require("mongoose");
const { companies } = require("../services/companyPractice");
const { levels, validFocus, topicScoresFor, reportFields, windowSize,
    learningProfiles, nextLevel } = require("../services/adaptiveLearning");

const formats = ["HR", "Technical", "DSA", "Resume"];
const formatLabels = { HR: "Behavioral", DSA: "Algorithms" };
const hasText = value => typeof value === "string" && value.trim().length > 0;
const validTurns = (turns, limit) => Array.isArray(turns) && turns.length <= limit && turns.every(turn =>
    hasText(turn?.question) && turn.question.length <= 12000 &&
    hasText(turn?.answer) && turn.answer.length <= 12000
);
const summaryFields = "role company interviewType experience difficulty totalQuestions overallScore createdAt adaptive focus";
const evaluationFields = [
    "overallScore", "technicalScore", "problemSolvingScore", "communicationScore",
    "confidenceScore", "strengths", "improvements", "feedback", "answerNotes",
];

function validSettings({ interviewType, role = "", company = "", difficulty, experience, totalQuestions = 10, adaptive = false, focus }) {
    return formats.includes(interviewType) && [3, 5, 10].includes(totalQuestions) &&
        (company === "" || companies.includes(company)) &&
        typeof adaptive === "boolean" && (!adaptive || (levels.includes(difficulty) && validFocus(interviewType, focus))) &&
        hasText(difficulty) && difficulty.length <= 40 && hasText(experience) && experience.length <= 40 &&
        typeof role === "string" && role.length <= 100 &&
        (interviewType !== "Technical" || hasText(role));
}

function retryDuration(seconds) {
    if (seconds < 60) return seconds === 1 ? "1 second" : `${seconds} seconds`;
    const minutes = Math.ceil(seconds / 60);
    const hours = Math.floor(minutes / 60);
    return [hours && `${hours}h`, minutes % 60 && `${minutes % 60}m`].filter(Boolean).join(" ");
}

function interviewError(res, error, message) {
    console.error(message, error.status || error.name);
    if (error.status === 429) {
        let wait = 0;
        // Only forward the retry duration, never quota details or account identifiers.
        try {
            const details = JSON.parse(error.message).error?.details;
            const hint = details?.find(item => item["@type"] === "type.googleapis.com/google.rpc.RetryInfo");
            const seconds = /^(\d+(?:\.\d+)?)s$/.exec(hint?.retryDelay);
            if (seconds) wait = Math.ceil(Number(seconds[1]));
        } catch {
            // Some limit responses have no structured retry information.
        }
        const timed = Number.isSafeInteger(wait) && wait > 0;
        if (timed) res.set("Retry-After", String(wait));
        return res.status(429).json({
            success: false,
            message: timed ? `AI request limit reached. Try again in ${retryDuration(wait)}.`
                : "AI request limit reached. Please try again later.",
        });
    }
    if (error.cause?.code === "INCOMPLETE_GENERATION") {
        return res.status(503).json({
            success: false,
            message: "The interviewer couldn’t generate a complete response. Please try again.",
        });
    }
    if ([408, 500, 502, 503, 504].includes(error.status) || ["AbortError", "TimeoutError"].includes(error.name)) {
        return res.status(503).json({
            success: false,
            message: "The interviewer is temporarily unavailable. Please try again in a moment.",
        });
    }
    return res.status(500).json({ success: false, message });
}

exports.startInterview = async (req, res) => {
    try {
        const settings = { ...req.body };
        // FormData sends numbers as strings.
        settings.totalQuestions = Number(settings.totalQuestions ?? 10);
        if (settings.adaptive === "true" || settings.adaptive === "false") settings.adaptive = settings.adaptive === "true";
        if (!validSettings(settings)) {
            return res.status(400).json({ success: false, message: "Choose an interview type, experience and difficulty, and a role for technical interviews." });
        }
        const { interviewType, role, experience, difficulty, company } = settings;
        let resumeText = "";
        if (interviewType === "Resume") {
            // The web client reads PDFs locally so the candidate can correct OCR
            // and remove contact details. Keep multipart uploads for older clients.
            if (req.file) {
                if (settings.resumeText !== undefined || req.file.buffer?.subarray(0, 5).toString() !== "%PDF-") {
                    return res.status(400).json({ success: false, message: "Upload a PDF or paste your resume text." });
                }
                try {
                    const data = await pdf(req.file.buffer);
                    resumeText = data.text.trim();
                } catch {
                    return res.status(400).json({ success: false, message: "This PDF could not be read. Use an unlocked PDF or paste your resume text." });
                }
                if (!resumeText) {
                    return res.status(400).json({ success: false, message: "This PDF has no selectable text. Reopen the resume form for text recognition or paste your resume text." });
                }
            } else if (hasText(settings.resumeText)) {
                resumeText = settings.resumeText.trim();
            }
            if (!resumeText) {
                return res.status(400).json({ success: false, message: "Choose a readable PDF or paste your resume text." });
            }
            if (resumeText.length > 20000) {
                return res.status(400).json({ success: false, message: "Shorten your resume to 20,000 characters or fewer." });
            }
        }

        // Derive the focus from this account's scores, never from the setup form.
        let focus;
        if (settings.adaptive) {
            const filter = { user: req.user.id, interviewType };
            if (interviewType === "Technical") filter.role = role;
            const reports = await Interview.find(filter).select(reportFields)
                .sort({ createdAt: -1, _id: -1 }).limit(windowSize).lean();
            focus = learningProfiles(reports)[0]?.focus;
        }
        const generated = await generateInterviewQuestion(
            interviewType,
            role,
            experience,
            difficulty,
            resumeText,
            { company, focus, signal: req.generationSignal }
        );

        return res.status(200).json({
            success: true,
            interviewId: new Types.ObjectId(),
            totalQuestions: settings.totalQuestions,
            ...(company && { company }),
            ...(settings.adaptive && { adaptive: true, focus }),
            ...(interviewType === "DSA" ? generated : { question: generated }),
            resumeText,
        });

    } catch (error) {
        if (req.generationSignal?.aborted) return;
        return interviewError(res, error, "Failed to start interview.");
    }
};


exports.submitAnswer = async (req, res) => {
    try {
        const {
            currentQuestion,
            answer,
            conversation = [],
            interviewType,
            role,
            experience,
            difficulty,
            questionNumber,
            totalQuestions = 10,
            followUp = false,
            resumeText = "",
            adaptive = false,
            company,
            focus,
        } = req.body || {};

        if (!validSettings(req.body || {}) || !hasText(currentQuestion) || currentQuestion.length > 12000 || !hasText(answer) ||
            answer.length > 12000 || typeof followUp !== "boolean" || typeof resumeText !== "string" ||
            resumeText.length > 20000 || !validTurns(conversation, 2 * totalQuestions - 1) || !Number.isInteger(questionNumber) ||
            questionNumber < 1 || questionNumber > totalQuestions) {
            return res.status(400).json({
                success: false,
                message: "Provide a valid interview, question number and answer."
            });
        }

        const result = await generateFollowUpQuestion(
            interviewType,
            role,
            experience,
            difficulty,
            currentQuestion,
            answer,
            conversation,
            questionNumber,
            resumeText,
            totalQuestions,
            followUp,
            { adaptive, company, focus, signal: req.generationSignal }
        );

        return res.status(200).json({
            success: true,
            type: result.type,
            nextQuestion: result.question,
            ...(adaptive && result.type === "NEXT_QUESTION" && { nextDifficulty: nextLevel(difficulty, result.rating) }),
            ...(result.samples && { samples: result.samples }),
        });

    } catch (error) {
        if (req.generationSignal?.aborted) return;
        return interviewError(res, error, "Failed to process answer.");
    }
};
// Match the database's first-write-wins behavior while a scorecard is
// still being generated. Never share a pending report between accounts.
const pendingReports = new Map();

async function scoreAndSave(user, { interviewId, conversation, interviewType, role, company, experience,
    difficulty, totalQuestions, adaptive, focus }) {
    const filter = { _id: interviewId || new Types.ObjectId(), user };
    const scoreFields = evaluationFields.join(" ") + " company companyNote topicScores adaptive focus createdAt conversation -_id";
    const existing = interviewId && await Interview.findOne(filter).select(scoreFields).lean();
    if (existing) return { interviewId, result: existing };

    const turns = conversation.map(({ question, answer, questionNumber, followUp, difficulty: level }) => ({
        question,
        answer,
        ...(adaptive && { difficulty: level }),
        questionNumber: Number.isInteger(questionNumber) ? questionNumber : undefined,
        followUp: followUp === true,
    }));
    const evaluation = await generateInterviewEvaluation(turns, interviewType, { role, company, experience, difficulty, adaptive, focus });
    const record = { interviewType, role, experience, difficulty, totalQuestions, conversation: turns };
    if (company) {
        record.company = company;
        if (hasText(evaluation.companyNote) && evaluation.companyNote.length <= 600) {
            record.companyNote = evaluation.companyNote.trim();
        }
    }
    if (adaptive) Object.assign(record, { adaptive: true, focus });
    const scores = topicScoresFor(interviewType, evaluation.topicScores, turns);
    if (scores.length) record.topicScores = scores;
    for (const field of evaluationFields) record[field] = evaluation[field];
    // Never attach a note to the wrong answer if the model skipped an entry.
    if (!Array.isArray(record.answerNotes) || record.answerNotes.length !== turns.length ||
        !record.answerNotes.every(hasText)) {
        delete record.answerNotes;
    }

    // A repeated submission returns the first saved evaluation for this user's session.
    let result;
    try {
        result = await Interview.findOneAndUpdate(filter, { $setOnInsert: record }, {
            upsert: true, returnDocument: "after", runValidators: true, projection: scoreFields,
        }).lean();
    } catch (error) {
        if (error.code !== 11000) throw error;
        result = await Interview.findOne(filter).select(scoreFields).lean();
    }
    return { interviewId: filter._id, result };
}

function reportFor(user, settings) {
    if (!settings.interviewId) return scoreAndSave(user, settings);
    const key = user + ":" + settings.interviewId.toLowerCase();
    if (!pendingReports.has(key)) {
        const work = scoreAndSave(user, settings).finally(() => pendingReports.delete(key));
        pendingReports.set(key, work);
    }
    return pendingReports.get(key);
}

exports.evaluateInterview = async (req, res) => {
    try {
        const { interviewId, conversation, totalQuestions, adaptive } = req.body || {};
        // The original ten-question client did not limit follow-ups or send a length.
        const turnLimit = totalQuestions === undefined ? 40 : 2 * totalQuestions;
        if (!validSettings(req.body || {}) || !validTurns(conversation, turnLimit) || !conversation.length ||
            (adaptive && conversation.some(turn => !levels.includes(turn.difficulty))) ||
            (interviewId !== undefined && (typeof interviewId !== "string" || !Types.ObjectId.isValid(interviewId)))) {
            return res.status(400).json({ success: false, message: "Valid interview settings and answered questions are required." });
        }

        const { interviewId: id, result } = await reportFor(req.user.id, req.body);
        if (!result) return res.status(409).json({ success: false, message: "This session could not be saved." });
        // A retry or a second tab can share the same job. Check each caller's
        // answers without changing the shared result or echoing the transcript.
        const { conversation: savedTurns, ...scorecard } = result;
        if (!Array.isArray(savedTurns) || savedTurns.length !== conversation.length ||
            savedTurns.some((turn, index) => turn?.question !== conversation[index].question ||
                turn.answer !== conversation[index].answer)) {
            return res.status(409).json({
                success: false,
                code: "INTERVIEW_ANSWERS_CONFLICT",
                separateReportId: new Types.ObjectId(),
                message: "The saved report could not be matched to these answers.",
            });
        }
        return res.json({ success: true, interviewId: id, result: scorecard });
    } catch (error) {
        return interviewError(res, error, "Failed to evaluate interview.");
    }
};
exports.getInterviewHistory = async (req, res) => {
    try {
        const { page, format, q = "" } = req.query;
        const filter = { user: req.user.id };
        const sort = { createdAt: -1, _id: -1 };
        // Older clients consume the full records when no page is requested.
        if (page === undefined) {
            const interviews = await Interview.find(filter).sort(sort).lean();
            return res.json({ success: true, interviews });
        }
        if (typeof page !== "string" || !/^[1-9]\d{0,5}$/.test(page) ||
            (format && !formats.includes(format)) || typeof q !== "string" || q.length > 80) {
            return res.status(400).json({ success: false, message: "Invalid history filter." });
        }
        if (format) filter.interviewType = format;
        if (q.trim()) {
            const search = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
            filter.$or = ["role", "company", "interviewType", "difficulty", "experience", "conversation.question"]
                .map(key => ({ [key]: search }));
            // Search the labels people see in the UI as well as the stored format codes.
            for (const [code, label] of Object.entries(formatLabels)) {
                if (search.test(label)) filter.$or.push({ interviewType: code });
            }
        }

        const size = 10;
        const [interviews, total] = await Promise.all([
            Interview.find(filter).select(summaryFields).sort(sort).skip((Number(page) - 1) * size).limit(size).lean(),
            Interview.countDocuments(filter),
        ]);
        return res.json({ success: true, interviews, total, pages: Math.ceil(total / size) });
    } catch (error) {
        console.error("History error:", error.name);
        return res.status(500).json({ success: false, message: "Failed to fetch interview history." });
    }
};

exports.getInterview = async (req, res) => {
    try {
        const { id } = req.params;
        const interview = Types.ObjectId.isValid(id)
            ? await Interview.findOne({ _id: id, user: req.user.id }).select("-user -__v").lean()
            : null;
        if (!interview) {
            return res.status(404).json({ success: false, message: "This interview is unavailable." });
        }
        return res.json({ success: true, interview });
    } catch (error) {
        console.error("Interview lookup error:", error.name);
        return res.status(500).json({ success: false, message: "Could not load your interview." });
    }
};

exports.deleteInterview = async (req, res) => {
    try {
        const { id } = req.params;
        const result = Types.ObjectId.isValid(id)
            ? await Interview.deleteOne({ _id: id, user: req.user.id })
            : null;
        if (!result?.deletedCount) {
            return res.status(404).json({ success: false, code: "INTERVIEW_NOT_FOUND", message: "This interview is unavailable." });
        }
        return res.json({ success: true });
    } catch (error) {
        console.error("Interview deletion failed", error.name);
        return res.status(500).json({ success: false, message: "Could not delete this interview. Please try again." });
    }
};

exports.getDashboardAnalytics = async (req, res) => {
    try {

        const [dashboard] = await Interview.aggregate([
            { $match: { user: new Types.ObjectId(req.user.id) } },
            { $sort: { createdAt: -1, _id: -1 } },
            { $facet: {
                stats: [{ $group: {
                    _id: null,
                    totalInterviews: { $sum: 1 },
                    averageScore: { $avg: "$overallScore" },
                    highestScore: { $max: "$overallScore" },
                    latestScore: { $first: "$overallScore" },
                } }],
                recentInterviews: [
                    { $limit: 5 },
                    { $project: {
                        interviewType: 1, role: 1, company: 1, experience: 1, difficulty: 1, totalQuestions: 1, adaptive: 1, focus: 1,
                        overallScore: 1, createdAt: 1, improvements: { $slice: [{ $ifNull: ["$improvements", []] }, 1] },
                    } },
                ],
                learning: [
                    { $limit: 50 },
                    { $project: Object.fromEntries(reportFields.split(" ").map(key => [key, 1])) },
                ],
            } },
        ]);
        const stats = dashboard.stats[0];
        return res.json({
            success: true,
            analytics: {
                totalInterviews: stats?.totalInterviews ?? 0,
                averageScore: Math.round(stats?.averageScore ?? 0),
                highestScore: stats?.highestScore ?? 0,
                latestScore: stats?.latestScore ?? 0,
            },
            recentInterviews: dashboard.recentInterviews,
            learning: learningProfiles(dashboard.learning || []),
        });

    } catch (error) {

        console.error("Dashboard analytics error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Failed to load dashboard analytics.",
        });

    }
};

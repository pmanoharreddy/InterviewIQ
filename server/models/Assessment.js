const mongoose = require("mongoose");
const { Schema } = mongoose;

const answer = new Schema({
    language: { type: String, enum: ["javascript", "python", "java"], required: true },
    flagged: Boolean,
    javascript: { type: String, maxlength: 12000 },
    python: { type: String, maxlength: 12000 },
    java: { type: String, maxlength: 12000 },
}, { _id: false });

const mark = new Schema({
    samples: Number, hidden: Number, failedToRun: Boolean,
}, { _id: false });

const assessment = new Schema({
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    company: String,
    minutes: Number,
    startedAt: Date,
    deadline: Date,
    submittedAt: Date,
    state: { type: String, enum: ["active", "locked", "graded"], default: "active" },
    problems: [String],
    answers: [answer],
    revision: { type: Number, default: 0 },
    marks: [mark],
    score: Number,
});

assessment.index({ user: 1, startedAt: -1 });
assessment.index({ user: 1 }, { unique: true, partialFilterExpression: { state: "active" } });

module.exports = mongoose.model("Assessment", assessment);

const mongoose = require("mongoose");
const { companies } = require("../services/companyPractice");

const interviewSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        interviewType: {
            type: String,
            required: true,
            enum: ["Technical", "DSA", "HR", "Resume"],
        },

        role: {
            type: String,
            trim: true,
            default: "",
        },

        topic: {
            type: String,
            trim: true,
            default: "",
        },

        experience: {
            type: String,
            required: true,
        },

        difficulty: {
            type: String,
            required: true,
        },

        totalQuestions: { type: Number, enum: [3, 5, 10] },
        company: { type: String, enum: companies },
        companyNote: { type: String, maxlength: 600 },
        adaptive: Boolean,
        focus: String,
        topicScores: {
            type: [{ _id: false, topic: String, score: { type: Number, min: 0, max: 100 }, questionNumber: Number }],
            default: undefined,
        },
        answerNotes: { type: [String], default: undefined },

        conversation: [
            {
                questionNumber: Number,
                followUp: Boolean,
                difficulty: { type: String, enum: ["Easy", "Medium", "Hard"] },
                question: {
                    type: String,
                    required: true,
                },

                answer: {
                    type: String,
                    required: true,
                },
            },
        ],

        overallScore: {
            type: Number,
            required: true,
        },

        technicalScore: {
            type: Number,
            required: true,
        },

        problemSolvingScore: {
            type: Number,
            required: true,
        },

        communicationScore: {
            type: Number,
            required: true,
        },

        confidenceScore: {
            type: Number,
            required: true,
        },

        strengths: [
            {
                type: String,
            },
        ],

        improvements: [
            {
                type: String,
            },
        ],

        feedback: {
            type: String,
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

interviewSchema.index({ user: 1, createdAt: -1, _id: -1 });

module.exports = mongoose.model("Interview", interviewSchema);

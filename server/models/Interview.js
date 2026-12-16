const mongoose = require("mongoose");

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
        answerNotes: { type: [String], default: undefined },

        conversation: [
            {
                questionNumber: Number,
                followUp: Boolean,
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
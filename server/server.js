require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const interviewRoutes = require("./routes/interviewRoutes");

const app = express();


// Trust proxy (Required for Render)
app.set("trust proxy", 1);

// Middlewares
app.use(
    cors({
        origin: process.env.CLIENT_URL,
        credentials: true,
        // Reuse the browser's preflight permission across consecutive answer submissions.
        maxAge: 600,
    })
);

app.use(["/api/interview", "/api/assessments"], express.json({ limit: "1mb" }));
app.use(express.json());

app.use((error, req, res, next) => {
    if (error.type === "entity.too.large") {
        return res.status(413).json({ success: false, message: "This submission is too large. Please shorten your answer." });
    }
    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ success: false, message: "Could not read this submission. Please try again." });
    }
    next(error);
});

app.use(express.urlencoded({
    extended: true
}));
app.use(cookieParser());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/interview", interviewRoutes);
app.use("/api/assessments", require("./routes/assessmentRoutes"));

// Health Check Route
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "InterviewIQ Backend Running 🚀",
    });
});

// 404 Route
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found",
    });
});

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});

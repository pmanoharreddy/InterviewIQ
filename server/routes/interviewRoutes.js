const express = require("express");
const router = express.Router();
const multer = require("multer");
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 7 },
});

const {
    startInterview,
    submitAnswer,
    evaluateInterview,
    getInterviewHistory,
    deleteInterview,
    getDashboardAnalytics,
    getInterview,
} = require("../controllers/interviewController");

const authMiddleware = require("../middleware/authMiddleware");

// Question requests have no side effects. Stop work when the browser leaves.
// A report may already be saving, so let it finish for a later retry.
function cancelOnDisconnect(req, res, next) {
    const controller = new AbortController();
    req.generationSignal = controller.signal;
    res.once("close", () => {
        if (!res.writableEnded) controller.abort();
    });
    next();
}

router.post(
    "/start",
    authMiddleware,
    cancelOnDisconnect,
    (req, res, next) => {
        upload.single("resume")(req, res, error => {
            if (!error) return next();
            const tooLarge = error.code === "LIMIT_FILE_SIZE";
            return res.status(tooLarge ? 413 : 400).json({
                success: false,
                message: tooLarge ? "Your PDF must be 5 MB or smaller." : "Upload one PDF resume.",
            });
        });
    },
    startInterview
);

router.post(
    "/answer",
    authMiddleware,
    cancelOnDisconnect,
    submitAnswer
);
router.get("/test", (req, res) => {
    res.send("Interview routes are working");
});

router.post(
    "/evaluate",
    authMiddleware,
    evaluateInterview
);

router.get(
    "/history",
    authMiddleware,
    getInterviewHistory
);

router.get(
    "/dashboard",
    authMiddleware,
    getDashboardAnalytics
);

router.get("/history/:id", authMiddleware, getInterview);
router.delete("/history/:id", authMiddleware, deleteInterview);

module.exports = router;

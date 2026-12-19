const primary = "gemini-3.5-flash-lite";
const backup = "gemini-3.1-flash-lite";
const cooldownMs = 45000;

// Prefer the backup temporarily after two recent primary transport failures.
// Always keep the other model available if the preferred one also fails.
// State is process-local and contains no prompts, answers or user IDs.
function createModelPolicy(firstMs, secondMs, now = Date.now) {
    let lastFailure;
    let preferBackupUntil = 0;
    return {
        attempts() {
            const models = now() < preferBackupUntil ? [backup, primary] : [primary, backup];
            return models.map((model, i) => ({ model, timeout: i === 0 ? firstMs : secondMs }));
        },
        succeeded(model) {
            if (model !== primary) return;
            lastFailure = undefined;
            preferBackupUntil = 0;
        },
        failed(model) {
            if (model !== primary) return;
            const time = now();
            if (lastFailure !== undefined && time - lastFailure < cooldownMs) {
                preferBackupUntil = time + cooldownMs;
            }
            lastFailure = time;
        },
    };
}

module.exports = { createModelPolicy };

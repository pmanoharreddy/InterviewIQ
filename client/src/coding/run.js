// A failed worker cannot be reused for later cases, unlike a failed user solution.
class WorkerError extends Error {}

function javascriptRunner(signal) {
  const worker = new Worker(new URL("./javascript.worker.js", import.meta.url), { type: "module" });
  return {
    run(code, input) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => finish(new WorkerError("Runner timed out. Try again.")), 12000);
        const abort = () => finish(signal.reason);
        function finish(error, result) {
          clearTimeout(timer);
          signal.removeEventListener("abort", abort);
          if (error) reject(error);
          else resolve(result);
        }
        signal.addEventListener("abort", abort, { once: true });
        worker.onerror = () => finish(new WorkerError("Could not load the JavaScript runner. Refresh and retry."));
        worker.onmessage = ({ data }) => finish(data.error && new Error(data.error), data.result);
        worker.postMessage({ code, input });
      });
    },
    close: () => worker.terminate(),
  };
}

function equals(actual, expected) {
  if (actual === expected) return true;
  if (!actual || !expected || typeof actual !== "object" || typeof expected !== "object") return false;
  if (Array.isArray(actual) !== Array.isArray(expected)) return false;
  const keys = Object.keys(actual);
  return keys.length === Object.keys(expected).length &&
    keys.every(key => Object.hasOwn(expected, key) && equals(actual[key], expected[key]));
}

export function resultFor(test, { value, logs }) {
  const output = JSON.stringify(value, (_, v) => {
    if (typeof v === "number" && !Number.isFinite(v)) throw new Error("Return finite numbers.");
    if (v instanceof Set) throw new Error("Return a list instead of a set.");
    return v instanceof Map ? Object.fromEntries(v) : v;
  });
  if (output === undefined) throw new Error("Return a JSON value from solve.");
  if (output.length > 24000) throw new Error("Output too large. Return a smaller value.");
  const passed = Object.hasOwn(test, "expected") ? equals(JSON.parse(output), test.expected) : null;
  return { ...test, output, logs, passed };
}

export async function runCases(language, code, cases, signal, onReady, hints) {
  if (language === "java") {
    const { runJava } = await import("./java.js");
    const values = await runJava(code, cases.map(test => test.input), signal, onReady, hints);
    return values.map((raw, i) => {
      if (!raw.error) {
        try {
          return resultFor(cases[i], raw);
        } catch (error) {
          if (cases.length === 1) throw error;
          return { ...cases[i], passed: false, error: error.message, logs: raw.logs };
        }
      }
      if (cases.length === 1) throw new Error(raw.error);
      return { ...cases[i], passed: false, error: raw.error.slice(0, 600), logs: raw.logs };
    });
  }
  const runner = language === "python"
    ? await (await import("./python.js")).pythonRunner(signal)
    : javascriptRunner(signal);
  const results = [];
  try {
    signal.throwIfAborted();
    onReady?.();
    for (const test of cases) {
      signal.throwIfAborted();
      try {
        const raw = await runner.run(code, test.input);
        results.push(resultFor(test, raw));
      } catch (error) {
        if (signal.aborted || error instanceof WorkerError || cases.length === 1) throw error;
        results.push({ ...test, passed: false, error: (error.message || "Execution failed.").slice(0, 600) });
      }
    }
    return results;
  } finally {
    await runner.close();
  }
}

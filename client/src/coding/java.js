import harness from "./JavaHarness.java?raw";
import { javaType } from "./javaInput.js";

// Only JSON values become Java literals. Never insert an input key or text
// directly into the source, even for examples supplied by the model.
function literal(value, peers) {
  if (value === null) return "null";
  if (Array.isArray(value)) {
    const rows = peers.filter(Array.isArray);
    const items = rows.flat();
    return "new " + javaType(rows) + "{" + value.map(item => literal(item, items)).join(",") + "}";
  }
  if (typeof value === "object") {
    const pairs = Object.entries(value).flatMap(([key, item]) =>
      [JSON.stringify(key), literal(item, peers.map(peer => peer?.[key] ?? null))]);
    return "object(" + pairs.join(",") + ")";
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Use finite numbers as Java input.");
    const kind = javaType(peers);
    if (kind === "long") return value + "L";
    if (kind === "double" || !Number.isSafeInteger(value)) return value + "d";
    if (javaType([value]) === "long") return value + "L";
  }
  return JSON.stringify(value);
}

function sourceFor(code, inputs, hints, marker) {
  const peers = [...hints, ...inputs];
  const calls = inputs.map(input => [
    "try {",
    "  Object value = new Solution().solve(" + literal(input, peers) + ");",
    '  System.out.println("\\n' + marker + '=" + json(value, 0));',
    "} catch (Throwable error) {",
    '  System.out.println("\\n' + marker + '!" + quote(error.toString()));',
    "}",
  ].join("\n"));
  const solution = code.replace(/\bpublic\s+class\s+Solution\b/, "class Solution");
  return solution + "\n" + harness.replace("// RUN_CASES", () => calls.join("\n"));
}

function readOutput(stdout, count, marker) {
  let start = 0;
  return Array.from({ length: count }, () => {
    const index = stdout.indexOf("\n" + marker, start);
    if (index < 0) throw new Error("Java stopped before returning a result. Check your solve method.");
    const logs = stdout.slice(start, index).slice(0, 4096);
    const type = index + marker.length + 1;
    const end = stdout.indexOf("\n", type);
    if (end === -1 || end - type > 24001) throw new Error("Output too large. Return a smaller value.");
    start = end + 1;
    let value;
    try {
      value = JSON.parse(stdout.slice(type + 1, end));
    } catch {
      throw new Error("Return a JSON value with finite numbers from solve.");
    }
    return stdout[type] === "!" ? { error: value, logs } : { value, logs };
  });
}

function solutionFailure(error) {
  error.solutionFailure = true;
  return error;
}

export function runJava(code, inputs, signal, onReady, hints = []) {
  signal.throwIfAborted();
  const marker = "IQ" + crypto.randomUUID().replaceAll("-", "");
  const source = sourceFor(code, inputs, hints, marker);
  // Compile all cases together. Terminate the entire worker on completion,
  // cancellation or timeout so each Run starts with a clean compiler and VM.
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./java.worker.js", import.meta.url), { type: "module" });
    let timer = setTimeout(() => finish(new Error("Java took too long to load. Try again.")), 45000);
    const cancel = () => finish(signal.reason);
    function finish(error, results) {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      worker.terminate();
      if (error) reject(error);
      else resolve(results);
    }
    signal.addEventListener("abort", cancel, { once: true });
    worker.onerror = () => finish(new Error("Could not start Java. Try an up-to-date browser with WebAssembly GC."));
    worker.onmessage = ({ data }) => {
      if (data.type === "initialized") {
        onReady?.();
        clearTimeout(timer);
        timer = setTimeout(() => finish(solutionFailure(new Error("Java time limit reached. Check for an infinite loop."))), 15000);
        worker.postMessage({ cmd: "run", source, mainClass: "Main" });
      } else if (data.type === "init-error") {
        finish(new Error("Could not load Java. Check your connection and use a browser with WebAssembly GC."));
      } else if (data.type === "result") {
        if (!data.ok) {
          const message = data.stderr || data.error || "Could not compile Java. Check your Solution class.";
          finish(solutionFailure(new Error(message.replaceAll("Main.java", "Solution.java").slice(0, 600))));
          return;
        }
        try {
          finish(null, readOutput(data.stdout, inputs.length, marker));
        } catch (error) {
          finish(solutionFailure(error));
        }
      }
    };
    worker.postMessage({ cmd: "init", baseUrl: "java/", persistFiles: false });
  });
}

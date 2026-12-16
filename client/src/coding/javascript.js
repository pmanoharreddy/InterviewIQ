import variant from "@jitl/quickjs-singlefile-mjs-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";

let engine;
// This prelude and all solution code run inside QuickJS. No host functions are registered.
const prelude = [
  'let __output = "";',
  'function log(...args) {',
  '  if (__output.length >= 4096) return;',
  '  __output += args.map(v => typeof v === "string" ? v : JSON.stringify(v)).join(" ") + "\\n";',
  '  __output = __output.slice(0, 4096);',
  '}',
  'const console = { log, info: log, warn: log, error: log };',
].join("\n");

export async function runJavaScript(code, input) {
  engine ??= newQuickJSWASMModuleFromVariant(variant);
  const module = await engine;
  const vm = module.newContext();
  const deadline = Date.now() + 1000;
  vm.runtime.setMemoryLimit(16 * 1024 * 1024);
  vm.runtime.setMaxStackSize(512 * 1024);
  vm.runtime.setInterruptHandler(() => Date.now() >= deadline);
  function evaluate(source, filename) {
    const result = vm.evalCode(source, filename, { type: "global" });
    if (result.error) {
      const error = result.error.consume(handle => vm.dump(handle));
      const line = error?.stack?.match(/solution\.js:\d+(?::\d+)?/)?.[0];
      if (error?.message === "interrupted") throw new Error("Time limit reached. Check for an infinite loop.");
      throw new Error([line, error?.name, error?.message ?? String(error)].filter(Boolean).join(" · ").slice(0, 600));
    }
    return result.value;
  }
  try {
    evaluate(prelude, "console.js").dispose();
    evaluate(code, "solution.js").dispose();
    const value = JSON.stringify(JSON.stringify(input));
    const response = evaluate([
      'if (typeof solve !== "function") throw new Error("Define a function named solve.");',
      'const __value = solve(JSON.parse(' + value + '));',
      'if (__value === undefined) throw new Error("Return a value from solve. Printing alone does not return a value.");',
      'if (__value instanceof Promise) throw new Error("Use a synchronous function.");',
      'JSON.stringify({ value: __value, logs: __output }, (_, item) => {',
      '  if (typeof item === "number" && !Number.isFinite(item)) throw new Error("Return finite numbers. NaN and Infinity are not JSON values.");',
      '  if (item instanceof Set || item instanceof Map || ["undefined", "function", "symbol", "bigint"].includes(typeof item)) throw new Error("Return a JSON value. Convert collections to arrays or objects.");',
      '  return item;',
      '});',
    ].join("\n"), "runner.js").consume(handle => vm.getString(handle));
    if (response.length > 32000) throw new Error("Output too large. Return a smaller value.");
    return JSON.parse(response);
  } finally {
    vm.dispose();
  }
}

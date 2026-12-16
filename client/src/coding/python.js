import { createWorkerPool, loadModule } from "@pydantic/monty/wasm";

let modules;
export async function pythonRunner(signal) {
  modules ??= loadModule().catch(error => {
    modules = null;
    throw error;
  });
  const runtime = await modules;
  signal.throwIfAborted();
  const pool = await createWorkerPool(runtime, { maxProcesses: 1, requestTimeout: 5 });
  return {
    async run(code, input) {
      const session = await pool.checkout({
        limits: { maxMemory: 16 * 1024 * 1024, maxFeedDurationSecs: 1 },
      });
      let logs = "";
      try {
        signal.throwIfAborted();
        const value = await session.feedRun(code + "\n\nsolve(__test_input__)", {
          inputs: { __test_input__: input },
          printCallback: (_, text) => {
            if (logs.length < 4096) logs += text.slice(0, 4096 - logs.length);
          },
        });
        return { value, logs };
      } finally {
        await session.close();
      }
    },
    close: () => pool.close(),
  };
}

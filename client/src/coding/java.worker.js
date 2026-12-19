// The pinned LiveCodes worker accepts init/run messages. Route its file
// requests only to Vite's bundled compiler assets, including on the dev server.
import "@live-codes/java-wasm/dist/worker-java.js";
import compiler from "@live-codes/java-wasm/dist/teavm/compiler.wasm?url";
import sdk from "@live-codes/java-wasm/dist/teavm/compile-classlib-teavm.bin?url";
import runtime from "@live-codes/java-wasm/dist/teavm/runtime-classlib-teavm.bin?url";
import symbols from "@live-codes/java-wasm/dist/teavm/compiler.wasm-deobfuscator.wasm?url";

const assets = new Map([
  ["java/compiler.wasm", compiler],
  ["java/compile-classlib-teavm.bin", sdk],
  ["java/runtime-classlib-teavm.bin", runtime],
  ["java/compiler.wasm-deobfuscator.wasm", symbols],
]);
const load = self.fetch.bind(self);
self.fetch = async path => {
  if (!assets.has(path)) throw new Error("Java runs locally without network access.");
  return load(assets.get(path), { credentials: "omit" });
};

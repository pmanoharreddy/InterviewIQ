import { createWorker, OEM } from "tesseract.js";
import { simd } from "wasm-feature-detect";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import basicCore from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import simdCore from "tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url";
import english from "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url";

// All assets come from our own build. Only the trained language data is fetched,
// never the candidate's document or its rendered pages.
export async function createReader(signal, report) {
  const corePath = await simd() ? simdCore : basicCore;
  signal.throwIfAborted();
  const worker = await new Promise((resolve, reject) => {
    createWorker("eng", OEM.LSTM_ONLY, {
      workerPath, corePath, langPath: english.slice(0, english.lastIndexOf("/")),
      workerBlobURL: false, cacheMethod: "none",
      logger: ({ status, progress }) => {
        if (status === "recognizing text" && !signal.aborted) report(Math.round(progress * 100));
      },
      errorHandler: reject,
    }).then(resolve, reject);
  });
  if (signal.aborted) {
    await worker.terminate();
    signal.throwIfAborted();
  }
  return worker;
}

export async function recognizePage(readerReady, page, signal) {
  const size = page.getViewport({ scale: 1 });
  // Keep common resume fonts readable without processing a full print raster.
  const scale = Math.min(2.5, 2050 / Math.max(size.width, size.height));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  try {
    const [reader] = await Promise.all([
      readerReady,
      page.render({ canvas, viewport, background: "white" }).promise,
    ]);
    signal.throwIfAborted();
    const { data } = await reader.recognize(canvas);
    return data.text.trim();
  } finally {
    canvas.width = canvas.height = 0;
  }
}

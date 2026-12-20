import { createWorker, OEM } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import english from "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url";

// All assets come from our own build. Only the trained language data is fetched,
// never the candidate's document or its rendered pages.
export async function createReader(signal) {
  signal.throwIfAborted();
  const worker = await new Promise((resolve, reject) => {
    createWorker("eng", OEM.LSTM_ONLY, {
      workerPath, corePath, langPath: english.slice(0, english.lastIndexOf("/")),
      workerBlobURL: false, cacheMethod: "none",
      errorHandler: reject,
    }).then(resolve, reject);
  });
  if (signal.aborted) {
    await worker.terminate();
    signal.throwIfAborted();
  }
  return worker;
}

export async function recognizePage(reader, page, signal) {
  const size = page.getViewport({ scale: 1 });
  const scale = Math.min(3, 2600 / Math.max(size.width, size.height));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  try {
    await page.render({ canvas, viewport, background: "white" }).promise;
    signal.throwIfAborted();
    const { data } = await reader.recognize(canvas);
    return data.text.trim();
  } finally {
    canvas.width = canvas.height = 0;
  }
}

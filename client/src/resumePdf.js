import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { resumePages } from "./resumeText.js";

GlobalWorkerOptions.workerSrc = pdfWorker;

// PDF exports may contain ordinary text, scanned images, or glyphs converted
// to vector paths. Read each page separately to support mixed documents.
export async function readResume(file, signal, progress) {
  const data = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const task = getDocument({ data, isEvalSupported: false, enableXfa: false });
  let readerReady;
  let pageLabel;
  const cleanup = () => {
    readerReady?.then(reader => reader.terminate()).catch(() => {});
    task.destroy().catch(() => {});
  };
  signal.addEventListener("abort", cleanup, { once: true });
  try {
    const pdf = await task.promise;
    const text = await resumePages(pdf, signal, async (page, n) => {
      pageLabel = "Recognizing text on page " + n + " of " + pdf.numPages;
      progress(pageLabel + "…");
      const { createReader, recognizePage } = await import("./resumeOcr.js");
      signal.throwIfAborted();
      // Start loading the worker while PDF.js renders the first image.
      readerReady ??= createReader(signal, percent => progress(pageLabel + " · " + percent + "%"));
      return recognizePage(readerReady, page, signal);
    });
    return { text, recognized: Boolean(readerReady) };
  } finally {
    signal.removeEventListener("abort", cleanup);
    if (!signal.aborted) cleanup();
  }
}

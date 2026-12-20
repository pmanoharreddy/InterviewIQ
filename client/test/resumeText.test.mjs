import test from "node:test";
import assert from "node:assert/strict";
import { resumePages } from "../src/resumeText.js";

function documentWith(...pages) {
  const cleaned = [];
  return {
    numPages: pages.length, cleaned,
    async getPage(n) {
      return {
        getTextContent: async () => ({ items: pages[n - 1] }),
        cleanup: () => cleaned.push(n),
      };
    },
  };
}

test("a resume printed as outlines uses recognition even with no text items", async () => {
  const pdf = documentWith([]);
  const text = await resumePages(pdf, new AbortController().signal, async () => "Portfolio project");
  assert.equal(text, "Portfolio project");
  assert.deepEqual(pdf.cleaned, [1]);
});

test("read mixed PDFs in order and skip OCR on selectable text", async () => {
  const pdf = documentWith(
    [{ str: "Projects", hasEOL: true }, { str: "Search" }, { str: "tool" }],
    [{ str: "   " }, { str: "2" }],
    [{ str: "Expérience" }],
  );
  const calls = [];
  const text = await resumePages(pdf, new AbortController().signal, async (_, n) => {
    calls.push(n);
    return "Education";
  });
  assert.equal(text, "Projects\nSearch tool\n\nEducation\n\nExpérience");
  assert.deepEqual(calls, [2]);
  assert.deepEqual(pdf.cleaned, [1, 2, 3]);
});

test("stopping a read releases the page and skips remaining pages", async () => {
  const pdf = documentWith([], []);
  const controller = new AbortController();
  await assert.rejects(resumePages(pdf, controller.signal, () => {
    controller.abort();
    controller.signal.throwIfAborted();
  }), { name: "AbortError" });
  assert.deepEqual(pdf.cleaned, [1]);
});

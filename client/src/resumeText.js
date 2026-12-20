// Print-to-PDF can turn every glyph into an outline. A page may still have
// selectable whitespace or a page number, so look for letters before skipping OCR.
export async function resumePages(pdf, signal, recognize) {
  const pages = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    signal.throwIfAborted();
    const page = await pdf.getPage(n);
    try {
      const { items } = await page.getTextContent();
      signal.throwIfAborted();
      const native = items.map(item => (item.str || "") + (item.hasEOL ? "\n" : " "))
        .join("").replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").trim();
      const text = /\p{L}/u.test(native) ? native : await recognize(page, n);
      if (text) pages.push(text);
    } finally {
      page.cleanup();
    }
  }
  return pages.join("\n\n");
}

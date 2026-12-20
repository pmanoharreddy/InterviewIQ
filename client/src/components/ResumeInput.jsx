import { useEffect, useRef, useState } from "react";

export default function ResumeInput({ text, onChange }) {
  const [progress, setProgress] = useState("");
  const [notice, setNotice] = useState("");
  const [issue, setIssue] = useState("");
  const current = useRef(null);
  const input = useRef(null);
  const editor = useRef(null);
  useEffect(() => () => current.current?.abort(), []);

  function keepText(message = "") {
    current.current?.abort();
    current.current = null;
    input.current.value = "";
    setProgress("");
    setIssue(message);
    setNotice(text.trim() ? "Your previous text is still below." : "");
    onChange(text);
    editor.current.focus();
  }

  async function choose(file) {
    if (!file) return;
    current.current?.abort();
    setIssue("");
    setNotice("");
    setProgress("");
    if (file.size > 5 * 1024 * 1024 || !file.size || !/\.pdf$/i.test(file.name)) {
      keepText("Choose a non-empty PDF up to 5 MB or paste your resume below.");
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    current.current = controller;
    // The existing text stays visible until a replacement is ready to use.
    onChange(text, true);
    let timeout;
    let lastStatus;
    function report(status) {
      if (signal.aborted || status === lastStatus) return;
      lastStatus = status;
      setProgress(status);
      // Stop a stalled worker, but don't time out a multi-page PDF still making progress.
      clearTimeout(timeout);
      timeout = setTimeout(() => keepText("Reading stalled. Try another PDF or paste your resume below."), 90000);
    }
    report("Reading PDF…");
    signal.addEventListener("abort", () => clearTimeout(timeout), { once: true });

    try {
      const { readResume } = await import("../resumePdf");
      signal.throwIfAborted();
      const result = await readResume(file, signal, report);
      signal.throwIfAborted();
      if (!result.text.trim()) throw new Error("Empty PDF");
      if (text.trim() && result.text.trim().length > 20000) {
        keepText("The new PDF exceeds 20,000 characters. Choose a shorter file or paste a section.");
        return;
      }
      onChange(result.text);
      setNotice(result.recognized
        ? "Text recognized from the page. Check project names and technical terms before starting."
        : "PDF read successfully. Review the text below before starting.");
    } catch (err) {
      if (signal.aborted) return;
      keepText(err?.name === "PasswordException"
        ? "This PDF is locked. Choose an unlocked copy or paste your resume below."
        : "Couldn’t read the PDF. Paste your resume below or choose another file.");
    } finally {
      clearTimeout(timeout);
      if (!signal.aborted) {
        current.current = null;
        setProgress("");
      }
    }
  }

  const length = text.trim().length;
  return (
    <div className="resume-input">
      <label className="field-label" htmlFor="resume">Resume PDF</label>
      <input id="resume" ref={input} type="file" accept=".pdf,application/pdf" aria-describedby="resume-help"
        onChange={event => choose(event.target.files[0])} />
      <p id="resume-help">Choose a PDF up to 5 MB or paste your resume below. Scanned pages use English text recognition in this browser.</p>
      <div role="status">{progress || notice}</div>
      {progress && <button type="button" className="quiet" onClick={() => keepText()}>
        {text.trim() ? "Cancel replacement" : "Stop and paste text"}
      </button>}
      {issue && <p className="error" role="alert">{issue}</p>}
      <div className="resume-label">
        <label className="field-label" htmlFor="resume-text">Resume text</label>
        <span>{length.toLocaleString()} / 20,000</span>
      </div>
      <textarea id="resume-text" ref={editor} required readOnly={Boolean(progress)} rows={text ? 8 : 3}
        value={text} aria-describedby="resume-privacy" aria-invalid={length > 20000} spellCheck={false}
        placeholder="Paste your skills, projects and experience here."
        onChange={event => {
          setIssue("");
          setNotice("");
          onChange(event.target.value);
        }} />
      {length > 20000 && <p className="error" role="alert">Shorten the text to 20,000 characters before starting.</p>}
      <p id="resume-privacy">Only the text above goes to Gemini when you start. Remove any contact details you want to keep private.</p>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import { api, requestError } from "../config";
import { dateFor, formats, titleFor } from "../interviews";
import InterviewList from "../components/InterviewList";
import ResumeDraft from "../components/ResumeDraft";
import "./InterviewHistory.css";

function DeleteInterview({ interview, onCancel, onRemoved }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    return () => modal.close();
  }, []);

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await api.delete("/interview/history/" + encodeURIComponent(interview._id), { timeout: 15000 });
      if (!data?.success) throw new Error("Missing confirmation");
      onRemoved("Interview deleted.");
    } catch (err) {
      if (err.response?.data?.code === "INTERVIEW_NOT_FOUND") {
        onRemoved("This interview is no longer in your history.");
        return;
      }
      setError(requestError(err, "Couldn’t confirm deletion. Please try again."));
      setBusy(false);
    }
  }

  return (
    <dialog className="delete-interview" ref={dialog} aria-labelledby="delete-heading" aria-describedby="delete-details"
      onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}>
      <h2 id="delete-heading">Delete this interview?</h2>
      <div id="delete-details">
        <p><strong>{[interview.company, titleFor(interview)].filter(Boolean).join(" · ")}</strong><br />
          {dateFor(interview.createdAt)} · {interview.difficulty} · {interview.overallScore}/100</p>
        <p>This permanently removes its questions, answers and feedback. Your practice stats will update.</p>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="delete-actions">
        <button type="button" className="quiet" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" className="ink-link" disabled={busy} onClick={remove}>
          {busy ? "Deleting…" : "Delete interview"}
        </button>
      </div>
    </dialog>
  );
}

function HistoryResults({ params, changePage, clear, notify }) {
  const { draft, setLatestReport } = useOutletContext();
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { format, page, q } = params;

  useEffect(() => {
    const controller = new AbortController();
    api.get("/interview/history", { params: { page, q, format }, signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data?.interviews)) throw new Error("Missing interviews");
        setResult(data);
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(requestError(err, "Could not load your history."));
      });
    return () => controller.abort();
  }, [page, q, format, attempt]);

  function removed(message) {
    setLatestReport(report => report?._id === selected._id ? null : report);
    setSelected(null);
    notify(message);
    if (page > 1 && result.interviews.length === 1) {
      changePage(page - 1, true);
    } else {
      setResult(null);
      setAttempt(n => n + 1);
    }
  }

  if (error) return (
    <p role="alert">{error}{" "}
      <button className="quiet" onClick={() => { setError(""); setAttempt(attempt + 1); }}>Retry</button>
    </p>
  );
  if (!result) return <p role="status">Loading interviews…</p>;
  if (!result.interviews.length) return (
    <div className="first-interview">
      {format || q || page > 1 ? (
        <><h2>No matching interviews</h2><button className="quiet" onClick={clear}>Clear filters</button></>
      ) : draft ? (
        <><h2>No completed interviews yet</h2><p>Your report will appear here after you finish your interview.</p></>
      ) : (
        <><h2>Your first interview starts here</h2><Link className="quiet" to="/interview">Set up an interview →</Link></>
      )}
    </div>
  );

  return (
    <>
      <div className="list-heading">
        <p role="status">{result.total} {result.total === 1 ? "interview" : "interviews"}</p>
        <span>Most recent first</span>
      </div>
      <InterviewList interviews={result.interviews} onDelete={interview => { notify(""); setSelected(interview); }} />
      {selected && <DeleteInterview interview={selected} onCancel={() => setSelected(null)} onRemoved={removed} />}
      {result.pages > 1 && (
        <nav className="page-links" aria-label="History pages">
          <button className="quiet" disabled={page === 1} onClick={() => changePage(page - 1)}>← Previous</button>
          <span>{page} / {result.pages}</span>
          <button className="quiet" disabled={page >= result.pages} onClick={() => changePage(page + 1)}>Next →</button>
        </nav>
      )}
    </>
  );
}

export default function InterviewHistory() {
  const [search, setSearch] = useSearchParams();
  const [notice, setNotice] = useState("");
  const searchKey = search.toString();
  const q = (search.get("q") || "").slice(0, 80);
  const format = Object.hasOwn(formats, search.get("format")) ? search.get("format") : "";
  const page = /^[1-9]\d{0,5}$/.test(search.get("page")) ? Number(search.get("page")) : 1;

  function filter(event) {
    event.preventDefault();
    setNotice("");
    const data = new FormData(event.currentTarget);
    setSearch({ q: data.get("q").trim(), format: data.get("format") });
  }

  function reset() {
    setNotice("");
    setSearch({});
  }

  function changePage(next, replace = false) {
    if (!replace) setNotice("");
    setSearch({ q, format, page: String(next) }, { replace });
    window.scrollTo(0, 0);
  }

  return (
    <main className="archive wrap">
      <div className="spread-heading">
        <h1>Interview history</h1>
        <Link to="/interview" className="ink-link">New interview →</Link>
      </div>
      <ResumeDraft />
      <form key={`filters-${searchKey}`} onSubmit={filter}>
        <label>Search interviews
          <input type="search" name="q" defaultValue={q} placeholder="Company, role, format, difficulty or question" maxLength={80} />
        </label>
        <label>Format
          <select name="format" defaultValue={format}>
            <option value="">All formats</option>
            {Object.entries(formats).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
          </select>
        </label>
        <button className="ink-link">Search</button>
        {(q || format) && <button className="quiet" type="button" onClick={reset}>Reset</button>}
      </form>
      {notice && <p className="history-notice" role="status">{notice}</p>}
      <HistoryResults key={`results-${searchKey}`} params={{ q, format, page }} clear={reset}
        changePage={changePage} notify={setNotice} />
    </main>
  );
}

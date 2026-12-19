import { useEffect, useState } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import { api, requestError } from "../config";
import { formats } from "../interviews";
import InterviewList from "../components/InterviewList";
import ResumeDraft from "../components/ResumeDraft";
import "./InterviewHistory.css";

function HistoryResults({ params, changePage, clear }) {
  const { draft } = useOutletContext();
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
      <InterviewList interviews={result.interviews} />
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
  const searchKey = search.toString();
  const q = (search.get("q") || "").slice(0, 80);
  const format = Object.hasOwn(formats, search.get("format")) ? search.get("format") : "";
  const page = /^[1-9]\d{0,5}$/.test(search.get("page")) ? Number(search.get("page")) : 1;

  function filter(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setSearch({ q: data.get("q").trim(), format: data.get("format") });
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
        {(q || format) && <button className="quiet" type="button" onClick={() => setSearch({})}>Reset</button>}
      </form>
      <HistoryResults key={`results-${searchKey}`} params={{ q, format, page }} clear={() => setSearch({})}
        changePage={next => { setSearch({ q, format, page: String(next) }); window.scrollTo(0, 0); }} />
    </main>
  );
}

import { useEffect, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { FiArrowRight, FiClock, FiTrash2 } from "react-icons/fi";
import { api, requestError } from "../config";
import { companyProfiles } from "../companies";
import { dateFor } from "../interviews";
import { attempted, runAssessment } from "../coding/assessment";
import { assessmentBackup, removeAssessmentBackup } from "../coding/assessmentBackup";
import DeleteDialog from "../components/DeleteDialog";
import UnsyncedAnswers from "../components/UnsyncedAnswers";
import { languages } from "../coding/solution";
import AssessmentSession from "./AssessmentSession";
import "./Assessments.css";

// An active timer or report can be open in another tab of the same account.
function deletionChannel(userId) {
  try {
    return new BroadcastChannel("interviewiq:assessment-deleted:" + userId);
  } catch {
    return null;
  }
}

function startedAt(attempt) {
  const time = new Date(attempt.startedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return dateFor(attempt.startedAt) + ", " + time;
}

function AttemptRow({ attempt, onDelete, disabled }) {
  const label = attempt.state === "active" ? "Resume" : attempt.state === "locked" ? "Finish grading" : attempt.score + "%";
  return (
    <div className="assessment-attempt">
      <Link className="assessment-entry" to={"/assessments/" + attempt.id}>
        <span><strong>{attempt.company}</strong> · {attempt.minutes} min
          <small>{startedAt(attempt)} · {attempt.count} problems</small>
        </span>
        <strong>{label} <FiArrowRight aria-hidden="true" /></strong>
      </Link>
      <button type="button" className="history-delete" disabled={disabled}
        aria-label={"Delete " + attempt.company + " assessment from " + startedAt(attempt)}
        onClick={() => onDelete(attempt)}>
        <FiTrash2 aria-hidden="true" /> Delete
      </button>
    </div>
  );
}

function Setup({ initial }) {
  const navigate = useNavigate();
  const { user } = useOutletContext();
  const [attempts, setAttempts] = useState(initial.attempts);
  const [next, setNext] = useState(initial.next);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const [minutes, setMinutes] = useState(30);
  const [company, setCompany] = useState("General");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = attempts.find(a => a.state === "active");
  const history = attempts.filter(a => a !== active);
  const count = minutes / 30 + 1;

  async function loadMore() {
    if (loadingMore || !next) return;
    setLoadingMore(true);
    setMoreError("");
    try {
      const { data } = await api.get("/assessments", { params: { before: next } });
      setAttempts(current => [...current, ...data.attempts]);
      setNext(data.next);
    } catch (err) {
      setMoreError(requestError(err, "Couldn’t load older assessments. Please try again."));
    } finally {
      setLoadingMore(false);
    }
  }

  function removed(message) {
    removeAssessmentBackup(user.id, selected.id);
    const channel = deletionChannel(user.id);
    channel?.postMessage(selected.id);
    channel?.close();
    setAttempts(current => current.filter(a => a.id !== selected.id));
    setSelected(null);
    setNotice(message);
  }

  function row(attempt) {
    return <AttemptRow key={attempt.id} attempt={attempt} disabled={busy}
      onDelete={item => { setNotice(""); setSelected(item); }} />;
  }

  async function start() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/assessments", { company, minutes });
      navigate("/assessments/" + data.id);
    } catch (err) {
      setBusy(false);
      setError(requestError(err, "Couldn’t start your assessment. Please try again."));
    }
  }

  return (
    <main className="wrap assessment">
      <div className="spread-heading">
        <h1>Online assessment</h1>
        <Link className="quiet" to="/coding">Untimed coding practice →</Link>
      </div>
      <div className="assessment-setup">
        <section>
          {active ? (
            <>
              <h2>Continue your assessment</h2>
              <p>Your timer keeps running while you’re away. If time has run out, open the attempt to grade your saved answers.</p>
              {row(active)}
            </>
          ) : (
            <>
              <h2>Choose a practice set</h2>
              <label className="field-label" htmlFor="preset">Company preset</label>
              <select id="preset" disabled={busy} value={company} onChange={e => setCompany(e.target.value)}>
                <option>General</option>
                {Object.keys(companyProfiles).map(name => <option key={name}>{name}</option>)}
              </select>
              <p>{companyProfiles[company]?.DSA || "Practice a mix of problems on arrays, strings and efficient search."}</p>
              <fieldset className="assessment-choices" disabled={busy}>
                <legend className="field-label">Time limit</legend>
                {[30, 60, 90].map((duration, i) => (
                  <label key={duration}>
                    <input type="radio" name="minutes" checked={minutes === duration} onChange={() => setMinutes(duration)} />
                    {duration} min <small>{i + 2} problems</small>
                  </label>
                ))}
              </fieldset>
              <small>These are original practice sets. Repeating a preset gives you the same problems.</small>
            </>
          )}
        </section>
        <aside className="assessment-brief">
          <div className="assessment-label"><FiClock aria-hidden="true" /> {active ? "In progress" : "Before you start"}</div>
          <h2>{active?.count || count} problems in {active?.minutes || minutes} minutes</h2>
          <ul>
            <li>Use JavaScript, Python or Java. Only the selected language for each problem is graded.</li>
            <li>Each problem has 2 samples and 4 hidden tests. Each passed test earns equal credit.</li>
            <li>Code saves to your account. The timer keeps running if you leave. At zero, your last saved answers are submitted automatically.</li>
          </ul>
          {active ? <Link className="ink-link" to={"/assessments/" + active.id}>Open assessment →</Link>
            : <button className="ink-link" onClick={start} disabled={busy}>{busy ? "Starting…" : "Start assessment →"}</button>}
          {error && <p role="alert">{error}</p>}
        </aside>
      </div>
      {notice && <p className="history-notice" role="status">{notice}</p>}
      {(history.length > 0 || next) && <section className="assessment-history">
        <h2>Recent assessments</h2>
        {history.map(row)}
        {moreError && <p role="alert">{moreError}</p>}
        {next && <button type="button" className="quiet" disabled={loadingMore} onClick={loadMore}>
          {loadingMore ? "Loading…" : "Show older assessments"}
        </button>}
      </section>}
      {selected && <DeleteDialog kind="assessment" path={"/assessments/" + encodeURIComponent(selected.id)}
        onCancel={() => setSelected(null)} onRemoved={removed}>
        <p><strong>{selected.company} · {selected.minutes} min</strong><br />
          {startedAt(selected)} · {selected.state === "active" ? "In progress" :
            selected.state === "locked" ? "Awaiting grading" : selected.score + "%"}</p>
        <p>{selected.state === "active" ? "This stops the timer and permanently deletes your work. You can start a new assessment right away." :
          "This permanently deletes this attempt, including your saved code and any results."}</p>
      </DeleteDialog>}
    </main>
  );
}

function Grading({ attempt, onChange }) {
  const [problem, setProblem] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function finish() {
      try {
        const outputs = await runAssessment(attempt, signal, setProblem);
        signal.throwIfAborted();
        const { data } = await api.post("/assessments/" + attempt.id + "/grade", { outputs }, { signal });
        if (!signal.aborted) onChange(data);
      } catch (err) {
        if (!signal.aborted) setError(requestError(err, "Couldn’t run all tests. Check your connection and browser support, then retry."));
      }
    }
    finish();
    return () => controller.abort();
  }, [attempt, onChange, retry]);
  return (
    <main className="wrap assessment">
      <div className="spread-heading"><h1>{attempt.timedOut ? "Time’s up" : "Answers submitted"}</h1></div>
      <div className="assessment-notice">
        <h2>{error ? "Grading paused" : "Checking your solutions…"}</h2>
        {error ? <><p role="alert">{error}</p><button className="ink-link" onClick={() => { setError(""); setRetry(n => n + 1); }}>Retry grading</button></>
          : <p role="status">{problem !== null ? "Running tests for problem " + (problem + 1) + " of " + attempt.count + "." : "Preparing your report."}</p>}
        <p>Your answers are locked. Keep this tab open while tests run, or return to Assessments to finish grading later.</p>
      </div>
    </main>
  );
}

function Report({ attempt }) {
  const { user } = useOutletContext();
  const [backup] = useState(() => assessmentBackup(user.id, attempt));
  // Show ungraded edits for this visit without retaining them after the report.
  useEffect(() => { backup.clear(); }, [backup]);
  const passed = attempt.problems.reduce((n, p) => n + p.mark.samples + p.mark.hidden, 0);
  const total = attempt.problems.reduce((n, p) => n + p.cases.length + p.hiddenCount, 0);
  const seconds = Math.ceil((Date.parse(attempt.submittedAt) - Date.parse(attempt.startedAt)) / 1000);
  return (
    <main className="wrap assessment">
      <div className="spread-heading">
        <h1>Assessment report</h1>
        <Link className="quiet" to="/assessments">All assessments →</Link>
      </div>
      <section className="assessment-summary">
        <strong>{attempt.score}%</strong>
        <div>
          <div className="assessment-label">{attempt.company} · {dateFor(attempt.startedAt)}</div>
          <h2>{passed} of {total} tests passed</h2>
          <p>{attempt.timedOut ? "Time expired. Your last saved answers were submitted." :
            "Submitted after " + Math.floor(seconds / 60) + "m " + seconds % 60 + "s."} · {attempt.minutes} min limit</p>
        </div>
      </section>
      {backup.unsynced && <UnsyncedAnswers answers={backup.unsynced} finished />}
      {attempt.problems.map((problem, i) => {
        const { mark, cases, hiddenCount } = problem;
        const answer = attempt.answers[i];
        return (
          <section className="assessment-result" key={i}>
            <div>
              <div className="assessment-label">Problem {i + 1} · {attempted(answer) ? languages[answer.language] : "Unanswered"}</div>
              <h2>{problem.title}</h2>
              {mark.failedToRun && <p>No usable output. Check your function signature, syntax and return value.</p>}
            </div>
            <div className="assessment-breakdown">
              <span>Samples <strong>{mark.samples}/{cases.length}</strong></span>
              <span>Hidden <strong>{mark.hidden}/{hiddenCount}</strong></span>
            </div>
            <details>
              <summary>Review problem and solution</summary>
              <p>{problem.description}</p>
              {attempted(answer) && <pre>{answer[answer.language]}</pre>}
              <p><strong>Approach</strong> · {problem.hint}</p>
            </details>
          </section>
        );
      })}
      <p>Practice score based on tests run in your browser and checked by InterviewIQ.</p>
    </main>
  );
}

function AssessmentPage({ id }) {
  const { user } = useOutletContext();
  const [data, setData] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const channel = id && deletionChannel(user.id);
    function removed() {
      controller.abort();
      removeAssessmentBackup(user.id, id);
      setUnavailable(true);
    }
    if (channel) channel.onmessage = event => {
      if (event.data === id) removed();
    };
    api.get(id ? "/assessments/" + id : "/assessments", { signal: controller.signal })
      .then(res => { if (!controller.signal.aborted) setData(res.data); })
      .catch(err => {
        if (controller.signal.aborted) return;
        if (id && err.response?.data?.code === "ASSESSMENT_NOT_FOUND") return removed();
        setError(requestError(err, "Couldn’t open assessments."));
      });
    return () => {
      controller.abort();
      channel?.close();
    };
  }, [id, retry, user.id]);

  if (unavailable) return <main className="page-message">
    <p role="status">This assessment is no longer available.</p>
    <Link className="quiet" to="/assessments">All assessments →</Link>
  </main>;
  if (error) return <main className="page-message"><p role="alert">{error}</p>
    <button className="ink-link" onClick={() => { setError(""); setRetry(n => n + 1); }}>Try again</button>
    {id && <> <Link className="quiet" to="/assessments">All assessments</Link></>}
  </main>;
  if (!data) return <main className="page-message" role="status">Opening assessment…</main>;
  if (!id) return <Setup initial={data} />;
  if (data.state === "graded") return <Report attempt={data} />;
  if (data.state === "locked") return <Grading attempt={data} onChange={setData} />;
  return <AssessmentSession key={data.serverNow} attempt={data} onChange={setData} />;
}

export default function Assessments() {
  const { id } = useParams();
  return <AssessmentPage key={id || "setup"} id={id} />;
}

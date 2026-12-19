import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiCheck, FiClock, FiFlag } from "react-icons/fi";
import { api, requestError } from "../config";
import CodeWorkspace from "../coding/CodeWorkspace";
import { languages } from "../coding/solution";
import { answersFor, attempted, clockText, draftQueue, lengthError } from "../coding/assessment";

function useCountdown(attempt) {
  // Server time establishes the budget. Recompute from elapsed time so a
  // throttled background tab doesn't gain extra minutes.
  const [clock] = useState(() => {
    const duration = Date.parse(attempt.deadline) - attempt.serverNow;
    const wall = Date.now();
    const start = performance.now();
    return () => Math.max(0, Math.ceil((duration - Math.max(Date.now() - wall, performance.now() - start)) / 1000));
  });
  const [seconds, setSeconds] = useState(clock);
  useEffect(() => {
    const tick = () => setSeconds(clock());
    const interval = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [clock]);
  return seconds;
}

export default function AssessmentSession({ attempt, onChange }) {
  const { problems, count } = attempt;
  const path = "/assessments/" + attempt.id;
  const [params, setParams] = useSearchParams();
  // Change the editor in the same render as the click. Router navigation may
  // be deferred, so use the query only to restore the question on refresh.
  const [index, setIndex] = useState(() => {
    const selected = Number(params.get("problem")) - 1;
    return problems[selected] ? selected : 0;
  });
  const [drafts, setDrafts] = useState(attempt.answers);
  const [queue] = useState(() => draftQueue(attempt, async body =>
    (await api.patch(path, body, { timeout: 10000 })).data));
  const [saveState, setSaveState] = useState("Saved");
  const [error, setError] = useState("");
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const timer = useRef(null);
  const seconds = useCountdown(attempt);
  const expired = seconds === 0;
  const locked = expired || busy;
  const answers = useMemo(() => answersFor(drafts, problems), [drafts, problems]);
  const written = answers.filter(attempted).length;
  const flagged = drafts.filter(d => d.flagged).length;
  const problem = problems[index];
  const draft = drafts[index];
  const tooLong = lengthError(answers);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    timer.current = null;
    if (!queue.dirty() || sending.current) return;
    try {
      const result = await queue.flush();
      if (result) onChange(result);
      else if (!queue.dirty()) setSaveState("Saved");
    } catch (err) {
      setSaveState(requestError(err, "Unsaved changes. Retry saving."));
    }
  }, [onChange, queue]);

  useEffect(() => {
    const warn = event => {
      if (queue.dirty() || tooLong) {
        event.preventDefault();
        event.returnValue = true;
      }
    };
    const hide = () => { if (document.hidden) save(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("beforeunload", warn);
    window.addEventListener("online", save);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("online", save);
      save();
    };
  }, [queue, save, tooLong]);

  function update(next) {
    if (locked || sending.current) return;
    const changed = drafts.map((item, i) => i === index ? next : item);
    setDrafts(changed);
    if (next.language === draft.language && next.flagged === draft.flagged &&
      next[next.language] === draft[draft.language]) return;
    const snapshot = answersFor(changed, problems);
    if (lengthError(snapshot)) return;
    queue.edit(snapshot);
    setSaveState("Saving…");
    if (seconds <= 3) save();
    else timer.current ??= setTimeout(save, 600);
  }

  const submit = useCallback(async (timeout = false) => {
    if (sending.current) return;
    sending.current = true;
    clearTimeout(timer.current);
    timer.current = null;
    setBusy(true);
    setError("");
    try {
      // On timeout only read the server's locked copy. Never send late edits.
      if (timeout) {
        onChange((await api.get(path)).data);
      } else {
        const { locked, body } = await queue.submission();
        onChange(locked || (await api.post(path + "/submit", body)).data);
      }
      window.scrollTo(0, 0);
    } catch (err) {
      setError(requestError(err, "Couldn’t confirm submission. Please try again."));
      sending.current = false;
      setBusy(false);
      if (!timeout) save();
    }
  }, [path, queue, onChange, save]);

  useEffect(() => {
    if (!expired) return;
    const timeout = setTimeout(() => submit(true), 0);
    const retry = () => submit(true);
    window.addEventListener("online", retry);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("online", retry);
    };
  }, [expired, submit]);

  function pick(i) {
    save();
    setIndex(i);
    setParams({ problem: i + 1 }, { replace: true });
    setReview(false);
    window.scrollTo(0, 0);
  }

  const saveError = saveState !== "Saved" && saveState !== "Saving…";
  return (
    <main className="wrap assessment assessment-work">
      <div className="assessment-bar">
        <h1>{attempt.company} <span>· {attempt.minutes} min</span></h1>
        <div className="assessment-clock" role="timer" aria-label="Time remaining" data-low={seconds <= 300}>
          <FiClock aria-hidden="true" /> {clockText(seconds)}
        </div>
        <button className="ink-link" disabled={locked} onClick={() => { save(); setReview(!review); window.scrollTo(0, 0); }}>
          {review ? "Back to code" : "Review & submit"}
        </button>
      </div>
      {expired ? <div className="assessment-notice">
        <h2>Time’s up</h2>
        <p role="status">Your last saved answers count. {busy && "Checking submission…"}</p>
        {error && <><p role="alert">{error}</p><button className="ink-link" disabled={busy} onClick={() => submit(true)}>Retry</button></>}
      </div> : <>
        <div className="assessment-strip">
          <nav aria-label="Problems">
            {answers.map((answer, i) => (
              <button key={i} type="button" disabled={locked} aria-current={i === index && !review ? "step" : undefined}
                aria-label={"Problem " + (i + 1) + (attempted(answer) ? ", attempted" : ", unanswered") + (answer.flagged ? ", flagged" : "")}
                onClick={() => pick(i)}>
                {i + 1} {answer.flagged ? <FiFlag /> : attempted(answer) && <FiCheck />}
              </button>
            ))}
          </nav>
          <span>{written}/{count} attempted</span>
          {!saveError && !tooLong && <span className="assessment-sync">{saveState}</span>}
        </div>
        {tooLong && <p role="alert">Saving paused. {tooLong}</p>}
        {saveError && <p role="alert">{saveState} <button className="quiet" onClick={save}>Retry save</button></p>}
        {review ? <section className="assessment-review">
          <h2>Review your answers</h2>
          <p>{count - written} unanswered · {flagged} flagged. Submitting locks every answer and ends the timer.</p>
          {answers.map((answer, i) =>
            <button key={i} className="assessment-entry" disabled={locked} onClick={() => pick(i)}>
              <span>{i + 1}. {problems[i].title}
                <small>{attempted(answer) ? languages[answer.language] : "Unanswered"}{answer.flagged && " · Flagged"}</small>
              </span>
              <strong>Review →</strong>
            </button>)}
          {error && <p role="alert">{error}</p>}
          <button className="ink-link" disabled={locked || tooLong} onClick={() => submit()}>
            {busy ? "Submitting…" : "Submit assessment →"}
          </button>
        </section> : <div className="assessment-grid">
          <section className="assessment-question">
            <div className="assessment-label">Problem {index + 1} of {count}</div>
            <h2>{problem.title}</h2>
            <p>{problem.description}</p>
            <pre><code>solve({problem.parameter})</code></pre>
            <p>{problem.cases.length} samples · {problem.hiddenCount} hidden tests after submission</p>
            <div className="assessment-controls">
              <button className="quiet" aria-pressed={draft.flagged} disabled={locked}
                onClick={() => update({ ...draft, flagged: !draft.flagged })}>
                <FiFlag aria-hidden="true" /> {draft.flagged ? "Remove flag" : "Flag for review"}
              </button>
              {index < count - 1 && <button className="quiet" onClick={() => pick(index + 1)}>Next problem →</button>}
            </div>
          </section>
          <CodeWorkspace key={index} draft={draft} problem={problem} onChange={update} disabled={locked} />
        </div>}
      </>}
    </main>
  );
}

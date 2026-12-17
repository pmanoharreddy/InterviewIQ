import { useRef } from "react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import { formats } from "../interviews";
import { questions } from "../practiceQuestions";
import "./QuickPractice.css";

export default function QuickPractice() {
  const [params, setParams] = useSearchParams();
  const index = Number(params.get("question") || 1) - 1;
  const current = questions[index] ? index : 0;
  const item = questions[current];
  const notes = useRef(null);
  const prompt = useRef(null);
  const { drafts, setDrafts } = useOutletContext();
  const format = Object.keys(formats).find(key => formats[key] === item.format);
  const draft = drafts[current] || { answer: "", checked: [], reviewing: false };
  const update = change => setDrafts(prev => ({ ...prev, [current]: { ...draft, ...change } }));

  function review() {
    update({ reviewing: true });
    requestAnimationFrame(() => notes.current?.focus());
  }

  function move(step) {
    const next = (current + step + questions.length) % questions.length;
    setParams({ question: next + 1 }, { replace: true });
    window.scrollTo(0, 0);
    requestAnimationFrame(() => prompt.current?.focus({ preventScroll: true }));
  }

  return (
    <>
      <header className="masthead">
        <nav className="wrap workspace-nav">
          <Link to="/" className="wordmark">InterviewIQ</Link>
          <Link to={`/interview?format=${format}`}>Full interview →</Link>
        </nav>
      </header>
      <main className="quick wrap">
        <div className="spread-heading">
          <h1>Quick practice</h1>
          <p>Answers stay until you refresh or leave practice.</p>
        </div>
        <div className="quick-layout" key={current}>
          <section>
            <div className="file-meta"><span>{item.format}</span><span>{current + 1} / {questions.length}</span></div>
            <h2 ref={prompt} tabIndex={-1} aria-live="polite">{item.prompt}</h2>
            {item.problem && <Link className="quiet" to={"/coding?problem=" + item.problem}
              state={{ practiceQuestion: current + 1 }}>Solve in the code editor →</Link>}
            <label className="field-label" htmlFor="draft">Your answer</label>
            <textarea id="draft" value={draft.answer} rows={7} placeholder="How would you answer in an interview?"
              onChange={e => update({ answer: e.target.value })} />
            <div className="quick-actions">
              <button className="quiet" onClick={() => move(-1)}>← Previous</button>
              <button className="ink-link" disabled={!draft.answer.trim() && !draft.reviewing}
                onClick={() => draft.reviewing ? move(1) : review()}>
                {draft.reviewing ? "Next question →" : "Review answer"}
              </button>
            </div>
          </section>
          <aside ref={notes} tabIndex={-1} className="scratch-note" aria-live="polite">
            {draft.reviewing ? (
              <>
                <h3>Check your answer</h3>
                {item.checks.map(point => (
                  <label key={point}>
                    <input type="checkbox" checked={draft.checked.includes(point)}
                      onChange={e => update({ checked: e.target.checked
                        ? [...draft.checked, point] : draft.checked.filter(p => p !== point) })} />
                    {point}
                  </label>
                ))}
                <h3>One way to answer</h3>
                <p>{item.example}</p>
                <button className="quiet" onClick={() => update({ reviewing: false, checked: [] })}>Hide example</button>
              </>
            ) : (
              <>
                <h3>Think it through</h3>
                <p>{item.hint}</p>
                <p>Write a first draft, then compare it with a worked example and revise it here.</p>
                <button className="quiet" onClick={() => move(1)}>Try another question →</button>
              </>
            )}
          </aside>
        </div>
        <details className="practice-index">
          <summary>All practice questions <span>{Object.values(drafts).filter(d => d.answer.trim()).length} of {questions.length} answered</span></summary>
          <ol>
            {questions.map((question, i) => (
              <li key={question.prompt}>
                <button type="button" aria-current={i === current ? "step" : undefined} onClick={() => move(i - current)}>
                  <span>{i + 1}. {question.format}</span>
                  {question.prompt}
                  <strong>{drafts[i]?.answer.trim() ? "Answered" : ""}</strong>
                </button>
              </li>
            ))}
          </ol>
        </details>
      </main>
    </>
  );
}

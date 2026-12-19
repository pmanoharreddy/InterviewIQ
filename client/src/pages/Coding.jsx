import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { problems } from "../coding/problems";
import CodeWorkspace from "../coding/CodeWorkspace";
import "./Coding.css";

const storageKey = "interviewiq:code:";

function readDraft(id) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(storageKey + id)) || {};
    const language = sessionStorage.getItem(storageKey + "language");
    return language ? { ...draft, language } : draft;
  } catch {
    return {};
  }
}

function PracticeProblem({ problem, index, onPick }) {
  const [draft, setDraft] = useState(() => readDraft(problem.id));
  const [saved, setSaved] = useState(null);

  function save(next) {
    setDraft(next);
    try {
      sessionStorage.setItem(storageKey + problem.id, JSON.stringify(next));
      if (next.language) sessionStorage.setItem(storageKey + "language", next.language);
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }

  const first = problem.cases[0];
  return (
    <div className="coding-columns">
      <section className="coding-problem">
        <div className="file-meta"><span>{problem.level} · {problem.topic}</span><span>0{index + 1} / 0{problems.length}</span></div>
        <h2>{problem.title}</h2>
        <p>{problem.prompt}</p>
        <div className="coding-example">
          <dl>
            <div><dt>Input</dt><dd>{JSON.stringify(first.input)}</dd></div>
            <div><dt>Output</dt><dd>{JSON.stringify(first.expected)}</dd></div>
          </dl>
          <p>{problem.example}</p>
        </div>
        <details>
          <summary>Need a hint?</summary>
          <p>{problem.hint}</p>
        </details>
        <details>
          <summary>How to run your code</summary>
          <p>Return your answer from <code>solve</code>. Run all tests or enter one JSON value as custom input. Use <code>print</code> or <code>console.log</code> to inspect your work.</p>
          <p>Runs stay in your browser. Java uses TeaVM and Python uses Monty. Both download on first use and support a subset of their standard libraries. Press Escape, then Tab to leave the editor.</p>
        </details>
        <div className="problem-steps">
          <button className="quiet" disabled={index === 0} onClick={() => onPick(index - 1)}>← Previous</button>
          <button className="quiet" onClick={() => onPick((index + 1) % problems.length)}>
            {index === problems.length - 1 ? "First problem" : "Next problem"} →
          </button>
        </div>
      </section>
      <div className="coding-right">
        <CodeWorkspace draft={draft} onChange={save} problem={problem} />
        <p className="coding-privacy" role="status">{saved === false
          ? "Storage unavailable. Copy your code before leaving this problem."
          : "Runs in your browser. Drafts stay in this tab."}</p>
      </div>
    </div>
  );
}

export default function Coding() {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const previous = state?.practiceQuestion;
  const index = Math.max(0, problems.findIndex(p => p.id === params.get("problem")));
  const problem = problems[index];
  function pick(next) {
    setParams({ problem: problems[next].id }, { state });
    window.scrollTo(0, 0);
  }
  return (
    <>
      <header className="masthead">
        <nav className="wrap workspace-nav coding-nav" aria-label="Coding navigation">
          <Link to="/" className="wordmark">InterviewIQ</Link>
          <Link to={previous ? `/practice?question=${previous}` : "/practice"}>Practice</Link>
          <Link to="/interview?format=DSA">Interview →</Link>
        </nav>
      </header>
      <main className="coding-page wrap">
        <div className="spread-heading">
          <h1>Coding practice</h1>
          <select aria-label="Choose a problem" value={index} onChange={event => pick(Number(event.target.value))}>
            {problems.map((p, i) => <option key={p.id} value={i}>{i + 1}. {p.title}</option>)}
          </select>
        </div>
        <PracticeProblem key={problem.id} index={index} problem={problem} onPick={pick} />
      </main>
    </>
  );
}

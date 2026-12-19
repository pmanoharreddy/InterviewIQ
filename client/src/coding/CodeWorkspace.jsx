import { useEffect, useRef, useState } from "react";
import { FiCheckCircle, FiHelpCircle, FiPlay, FiRotateCcw, FiSquare, FiXCircle } from "react-icons/fi";
import CodeEditor from "./CodeEditor";
import { activeCode, customCase, languages, starter } from "./solution";
import { runCases } from "./run";
import "./CodeWorkspace.css";

function Cases({ tests, results, selected, onSelect }) {
  const test = tests[selected];
  const result = results?.[selected];
  return (
    <>
      <div className="case-choices" aria-label="Choose a test case">
        {tests.map((_, i) => {
          const status = results ? (results[i].passed ? "Passed" : "Failed") : "";
          return (
            <button type="button" key={i} aria-pressed={i === selected}
              aria-label={"Case " + (i + 1) + " " + status} data-status={status} onClick={() => onSelect(i)}>
              {status && (results[i].passed ? "✓ " : "× ")}Case {i + 1}
            </button>
          );
        })}
      </div>
      <dl className="case-data">
        <div><dt>Input</dt><dd>{JSON.stringify(test.input)}</dd></div>
        <div><dt>Expected</dt><dd>{JSON.stringify(test.expected)}</dd></div>
        {result && <div><dt>Returned</dt><dd>{result.error ? "No result" : result.output}</dd></div>}
      </dl>
    </>
  );
}

function TestField({ name, label, value, placeholder, onChange, onRun, disabled, issue, inputRef }) {
  const invalid = issue?.field === name;
  return (
    <label>{label}
      <input type="text" value={value ?? ""} onChange={event => onChange(event.target.value)}
        ref={inputRef} aria-invalid={invalid} aria-describedby={invalid ? "test-input-error" : undefined}
        onKeyDown={event => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            onRun();
          }
        }} spellCheck={false} maxLength={4096} placeholder={placeholder} disabled={disabled} />
    </label>
  );
}

export default function CodeWorkspace({ problem, example, draft, onChange, disabled = false }) {
  const [custom, setCustom] = useState(!problem);
  const [selected, setSelected] = useState(0);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [issue, setIssue] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const inputRef = useRef(null);
  const expectedRef = useRef(null);
  const [runStatus, setRunStatus] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  const language = draft.language || "javascript";
  const code = activeCode(draft, problem);
  const result = results?.[selected];
  const passed = results?.filter(item => item.passed).length;
  const overLimit = code.length > 12000;
  const running = Boolean(runStatus);
  const locked = disabled || running;

  function clearResults() {
    setResults(null);
    setError("");
    setIssue(null);
    setConfirmReset(false);
  }

  function update(change) {
    clearResults();
    onChange({ ...draft, ...change });
  }

  function stop() {
    request.current?.abort();
    request.current = null;
    setRunStatus("");
    setError("Run stopped.");
  }

  async function run() {
    if (locked || request.current || overLimit || !code.trim()) return;
    clearResults();
    let cases = problem?.cases;
    if (custom) {
      try {
        cases = [customCase(draft)];
      } catch (err) {
        setIssue(err);
        (err.field === "expected" ? expectedRef : inputRef).current?.focus();
        return;
      }
    }
    const controller = new AbortController();
    request.current = controller;
    setRunStatus(language === "python" ? "Loading Python…" : "Running…");
    try {
      const data = await runCases(language, code, cases, controller.signal, () => setRunStatus("Running…"));
      if (controller.signal.aborted) return;
      setResults(data);
      setSelected(Math.max(0, data.findIndex(test => test.passed === false)));
    } catch (err) {
      if (!controller.signal.aborted) setError((err.message || "Could not run your solution.").slice(0, 600));
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setRunStatus("");
      }
    }
  }

  const status = runStatus || (!results ? "" : custom
    ? (result.passed === null ? "Finished" : result.passed ? "Matches expected" : "Output differs")
    : passed + " / " + results.length + " passed");

  return (
    <section className="code-workspace" aria-label="Coding environment">
      <div className="code-tools">
        <select value={language} aria-label="Programming language" disabled={locked}
          onChange={e => update({ language: e.target.value })}>
          {Object.entries(languages).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <button type="button" className="code-reset" disabled={locked} aria-expanded={confirmReset}
          onClick={() => setConfirmReset(!confirmReset)}><FiRotateCcw aria-hidden="true" /> Reset</button>
        {running ? (
          <button type="button" className="code-run" onClick={stop}><FiSquare aria-hidden="true" /> Stop</button>
        ) : (
          <button type="button" className="code-run" disabled={disabled || overLimit || !code.trim()} onClick={run}>
            <FiPlay aria-hidden="true" /> {custom ? "Run" : "Run tests"}
          </button>
        )}
      </div>
      {confirmReset && (
        <div className="reset-note">
          Restore the {languages[language]} starter?
          <button type="button" className="quiet" onClick={() => setConfirmReset(false)}>Cancel</button>
          <button type="button" className="quiet" disabled={locked} onClick={() => {
            update({ [language]: starter(language, problem) });
            setResetTick(t => t + 1);
          }}>Restore</button>
        </div>
      )}
      <CodeEditor key={resetTick} code={code} language={language} onChange={value => update({ [language]: value })}
        disabled={locked} onRun={run} />
      <div className="editor-foot">
        <span>{language === "python" ? "Python subset · Monty" : "JavaScript · QuickJS"}</span>
        {overLimit ? <span role="alert">Over 12,000 characters</span> : <span className="run-shortcut">Ctrl / ⌘ + Enter to run</span>}
      </div>
      <div className="code-tests">
        <div className="test-nav">
          {problem && <button type="button" disabled={locked} aria-pressed={!custom}
            onClick={() => { if (custom) { clearResults(); setSelected(0); setCustom(false); } }}>Test cases</button>}
          {problem ? <button type="button" disabled={locked} aria-pressed={custom}
            onClick={() => { if (!custom) { clearResults(); setSelected(0); setCustom(true); } }}>Custom input</button>
            : <strong>Test your code</strong>}
          {custom && (
            <div className="test-actions">
              {example && !draft.input?.trim() && !draft.expected?.trim() && (
                <button type="button" disabled={locked} onClick={() => {
                  update({ input: JSON.stringify(example.input), expected: JSON.stringify(example.expected) });
                  inputRef.current?.focus();
                }}>Use example</button>
              )}
              <button type="button" aria-expanded={showHelp} aria-controls="json-guide"
                onClick={() => setShowHelp(!showHelp)}><FiHelpCircle aria-hidden="true" /> JSON guide</button>
            </div>
          )}
          <span role="status" className={results?.some(test => test.passed === false) ? "has-failure" : ""}>
            {custom && result?.passed === true && <FiCheckCircle aria-hidden="true" />}
            {custom && result?.passed === false && <FiXCircle aria-hidden="true" />}
            {status}
          </span>
        </div>
        {custom ? (
          <>
            <div className="json-guide" id="json-guide" hidden={!showHelp}>
              <p>Pass one JSON value to <code>solve</code>. Match the question’s input type and key names.</p>
              <dl>
                <div><dt>Object</dt><dd>{'{"numbers":[2,7],"target":9}'}</dd></div>
                <div><dt>Array</dt><dd>[2,7,11,15]</dd></div>
                <div><dt>Text</dt><dd>&quot;hello&quot;</dd></div>
              </dl>
              <p>Return your result from <code>solve</code>. Leave the expected output blank to see the result without comparing it.</p>
            </div>
            <div className="custom-case">
              <TestField name="input" inputRef={inputRef} issue={issue}
                label="Input · JSON" value={draft.input} disabled={locked} placeholder="Enter a JSON value"
                onChange={input => update({ input })} onRun={run} />
              <TestField name="expected" inputRef={expectedRef} issue={issue}
                label="Expected output · optional" value={draft.expected} disabled={locked} placeholder="Compare with…"
                onChange={expected => update({ expected })} onRun={run} />
            </div>
            {issue && <p id="test-input-error" role="alert" className="input-issue">{issue.message}</p>}
            {result && <pre className="run-output">Returned  {result.output}</pre>}
          </>
        ) : (
          <Cases tests={problem.cases} results={results} selected={selected} onSelect={setSelected} />
        )}
        {error && <pre role="alert" className="run-error">{error}</pre>}
        {result?.error && <pre role="alert" className="run-error">Case {selected + 1} · {result.error}</pre>}
        {result?.logs && <div className="run-logs">Console<pre>{result.logs}</pre></div>}
      </div>
    </section>
  );
}

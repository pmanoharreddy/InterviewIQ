import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useOutletContext } from "react-router-dom";
import { FiBookOpen, FiChevronDown, FiPause, FiRadio } from "react-icons/fi";
import { api, requestError } from "../config";
import { settingsFor, titleFor } from "../interviews";
import { activeCode, interviewAnswer, interviewProblem } from "../coding/solution";
import { nextBuiltInQuestion } from "../coding/interviewQuestions";
import { canKeepDraft } from "../draftStorage";
import "./InterviewSession.css";

const CodeWorkspace = lazy(() => import("../coding/CodeWorkspace"));
const storageMessages = {
  browser: "Saved in this browser until you finish, discard or sign out.",
  tab: "Draft saved in this tab only.",
  tabFallback: "Couldn’t keep this draft in the browser. It’s saved in this tab only.",
  memory: "Storage unavailable. Keep this page open.",
  conflict: "Another draft is saved in this browser. This one stays in this tab.",
};

function promptText(text) {
  return text.split(/(`[^`\n]+`)/g).map((part, i) =>
    i % 2 ? <code key={i}>{part.slice(1, -1)}</code> : part);
}

function submissionHint(includesCode, answer, followUp) {
  if (includesCode) {
    return answer.trim()
      ? "Your code and explanation will be submitted together."
      : "Your code is ready to submit. The explanation is optional.";
  }
  if (answer.trim()) return "Only your written answer will be submitted.";
  return followUp
    ? "Answer in words or revise your previous code."
    : "Write code or an explanation to enable Submit.";
}

function CodingPrompt({ question, previous, builtIn }) {
  return (
    <>
      <h2>{promptText(question)}</h2>
      {previous ? (
        <details className="original-question">
          <summary><FiChevronDown aria-hidden="true" /> Original question</summary>
          <p>{promptText(previous)}</p>
        </details>
      ) : (
        <p className="solve-note">Return a value from <code>solve(data)</code>. Tests run locally.</p>
      )}
      {builtIn && <p className="built-in-note">Live questions were unavailable. This set skips follow-ups and requests feedback at the end.</p>}
    </>
  );
}

export default function InterviewSession() {
  const { state } = useLocation();
  const { draft, saveDraft, storage, externalRevision, setLatestReport } = useOutletContext();
  const session = draft || state;
  const [reportPath, setReportPath] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const request = useRef(null);
  const heading = useRef(null);
  useEffect(() => () => request.current?.abort(), [externalRevision]);

  if (reportPath) return <Navigate to={reportPath} replace />;
  if (!session?.firstQuestion) return <Navigate to="/interview" replace />;

  const { currentQuestion = session.firstQuestion, answer = "", questionNumber = 1,
    conversation = [], followUp = false, evaluationPending = false, interviewId } = session;
  const settings = settingsFor(session);
  const busy = Boolean(status);
  const isCoding = settings.interviewType === "DSA" && !evaluationPending;
  const builtIn = isCoding && session.builtInQuestions;
  const coding = session.coding || {};
  const problem = isCoding ? interviewProblem(session) : undefined;
  const submission = interviewAnswer(session);
  const tooLong = submission.length > 12000;
  const canSubmit = evaluationPending || (submission.trim().length > 0 && !tooLong);
  const includesCode = isCoding && submission !== answer;

  async function evaluate(turns, signal) {
    setStatus("Preparing feedback on your answers…");
    const { data } = await api.post("/interview/evaluate", {
      ...settings, interviewId, conversation: turns,
    }, { signal, timeout: 110000 });
    signal.throwIfAborted();
    if (!data.result) throw new Error("Missing feedback");
    const reportId = data.interviewId || interviewId;
    // Keep the transcript out of browser history. Reloads read the saved report by ID.
    setLatestReport({ ...data.result, ...settings, conversation: turns, _id: reportId });
    setReportPath(reportId ? `/history/${reportId}` : "/interview-result");
    saveDraft(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (request.current || !canSubmit) return;
    const controller = new AbortController();
    request.current = controller;
    setError("");
    try {
      if (evaluationPending) {
        await evaluate(conversation, controller.signal);
        return;
      }
      let data;
      if (builtIn) {
        data = nextBuiltInQuestion(builtIn, questionNumber);
      } else {
        setStatus("Reviewing your answer…");
        const response = await api.post("/interview/answer", {
          ...settings, currentQuestion, answer: submission, questionNumber, followUp, conversation,
          resumeText: session.resumeText,
        }, { signal: controller.signal, timeout: 110000 });
        controller.signal.throwIfAborted();
        data = response.data;
      }

      const turns = [...conversation, { question: currentQuestion, answer: submission, questionNumber, followUp }];
      if (data.type === "END_INTERVIEW") {
        saveDraft({ ...session, conversation: turns, answer: "", evaluationPending: true,
          coding: undefined, previousCode: undefined, samples: undefined });
        await evaluate(turns, controller.signal);
        return;
      }
      if (!data.nextQuestion || !["NEXT_QUESTION", "FOLLOW_UP"].includes(data.type)) {
        throw new Error("Missing question");
      }
      saveDraft({
        ...session, conversation: turns, answer: "", currentQuestion: data.nextQuestion,
        questionNumber: data.type === "NEXT_QUESTION" ? questionNumber + 1 : questionNumber,
        followUp: data.type === "FOLLOW_UP",
        coding: isCoding && data.type === "FOLLOW_UP" ? coding : coding.language ? { language: coding.language } : undefined,
        samples: data.type === "FOLLOW_UP" ? session.samples : data.samples,
        previousCode: isCoding && data.type === "FOLLOW_UP" ? activeCode(coding, problem) : undefined,
      });
      heading.current?.focus();
      window.scrollTo(0, 0);
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(requestError(err, "Could not finish that step. Your answers are here. Try again."));
      }
    } finally {
      request.current = null;
      setStatus("");
    }
  }

  return (
    <main className={isCoding ? "session-paper coding-session wrap" : "session-paper"}>
      <div className="session-head">
        <div>
          <h1>{titleFor(session)}</h1>
          <p>{settings.difficulty} · {settings.experience}</p>
        </div>
        <Link className="quiet pause-session" to="/dashboard">
          {isCoding && <FiPause aria-hidden="true" />} Pause &amp; exit
        </Link>
      </div>
      <div className="progress-rule" aria-hidden="true">
        {Array.from({ length: settings.totalQuestions }, (_, index) => (
          <span className={index < questionNumber ? "filled" : ""} key={index} />
        ))}
      </div>
      <div className={isCoding ? "session-split" : undefined}>
        <div className="session-prompt" aria-live="polite" tabIndex={-1} ref={heading}>
          <div className="question-meta">
            <p className="session-position">Question {questionNumber} of {settings.totalQuestions}{followUp && " · Follow-up"}</p>
            {isCoding && <span className="question-source">
              {builtIn ? <><FiBookOpen aria-hidden="true" /> Built-in</> : <><FiRadio aria-hidden="true" /> Gemini</>}
            </span>}
          </div>
          {isCoding
            ? <CodingPrompt question={currentQuestion} previous={followUp && conversation.at(-1)?.question} builtIn={builtIn} />
            : <h2>{evaluationPending ? "Your answers are ready for review." : currentQuestion}</h2>}
        </div>
        {isCoding && <Suspense fallback={<p className="editor-opening" role="status">Opening the editor…</p>}>
          <CodeWorkspace key={`${conversation.length}-${externalRevision}`} draft={coding} disabled={busy}
            problem={problem}
            onChange={next => saveDraft({ ...session, coding: next })} />
        </Suspense>}
        {!evaluationPending && (
          <div className="session-writing">
            <div className="answer-caption">
              <label htmlFor="interview-answer">{isCoding ? (followUp ? "Answer the follow-up" : "Explain your approach") : "Your answer"}</label>
              <span>{isCoding ? "Total " + submission.length.toLocaleString() + " / 12,000" : (answer.trim() ? answer.trim().split(/\s+/).length : 0) + " words"}</span>
            </div>
            <textarea id="interview-answer" form="session-response" rows={isCoding ? 4 : 8} maxLength={12000}
              aria-describedby={isCoding || tooLong ? "submission-help" : undefined}
              readOnly={busy} value={answer}
              placeholder={!isCoding ? "Take a moment to think, then write your answer…" : followUp
                ? "Respond to the follow-up in your own words…"
                : "Describe your logic, important edge cases and time complexity…"}
              onChange={event => saveDraft({ ...session, answer: event.target.value })}
              onKeyDown={event => {
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.currentTarget.form.requestSubmit();
                }
              }} />
            {tooLong ? (
              <p className="error" id="submission-help" role="alert">
                {isCoding ? "Shorten the combined code and explanation to 12,000 characters." : "Shorten the answer to 12,000 characters."}
              </p>
            ) : isCoding && (
              <p className="submission-help" id="submission-help">{submissionHint(includesCode, answer, followUp)}</p>
            )}
          </div>
        )}
      </div>
      <form id="session-response" onSubmit={submit}>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="submit-row">
          <div className="save-options">
            {canKeepDraft(session) && (
              <label>
                <input type="checkbox" checked={Boolean(session.keepOnDevice)} disabled={busy}
                  onChange={event => saveDraft({ ...session, keepOnDevice: event.target.checked })} />
                Keep this draft after closing the tab
              </label>
            )}
            <span role="status">{status || storageMessages[storage]}</span>
          </div>
          {busy ? (
            <button type="button" className="quiet stop-waiting" onClick={() => request.current?.abort()}>
              Stop waiting
            </button>
          ) : (
            <button className="ink-link" disabled={!canSubmit}>
              {evaluationPending ? "Get feedback" : "Submit answer →"}
            </button>
          )}
        </div>
      </form>
      {conversation.length > 0 && (
        <details className="previous-answers">
          <summary>Previous answers ({conversation.length})</summary>
          {conversation.map((turn, index) => (
            <div key={index}><h3>{turn.question}</h3><p className={settings.interviewType === "DSA" ? "code-answer" : ""}>{turn.answer}</p></div>
          ))}
        </details>
      )}
    </main>
  );
}

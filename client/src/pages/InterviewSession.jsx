import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useOutletContext } from "react-router-dom";
import { api, requestError } from "../config";
import { settingsFor, titleFor } from "../interviews";
import { activeCode, interviewAnswer } from "../coding/solution";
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
  const submission = interviewAnswer(session);
  const tooLong = submission.length > 12000;
  const canSubmit = evaluationPending || (submission.trim().length > 0 && !tooLong);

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
          coding: undefined, previousCode: undefined });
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
        previousCode: isCoding && data.type === "FOLLOW_UP" ? activeCode(coding) : undefined,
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
    <main className={isCoding ? "session-paper coding-session" : "session-paper"}>
      <div className="session-head">
        <div>
          <h1>{titleFor(session)}</h1>
          <p>{settings.difficulty} · {settings.experience}</p>
        </div>
        <Link className="quiet" to="/dashboard">Pause &amp; exit</Link>
      </div>
      <div className="progress-rule" aria-hidden="true">
        {Array.from({ length: settings.totalQuestions }, (_, index) => (
          <span className={index < questionNumber ? "filled" : ""} key={index} />
        ))}
      </div>
      <div className={isCoding ? "session-split" : undefined}>
        <div aria-live="polite">
          <p className="session-position">Question {questionNumber} of {settings.totalQuestions}{followUp && " · Follow-up"}{builtIn && " · Built-in"}</p>
          <h2 ref={heading} tabIndex={-1}>{evaluationPending ? "Your answers are ready for review." : currentQuestion}</h2>
          {isCoding && <div className="solution-guide">
            <p>Write a function named <code>solve</code> that returns your answer. Supply one JSON value as input. For multiple arguments, use an array or object.</p>
            {builtIn && <p>Live questions were unavailable. This set has no follow-ups. We’ll send your answers for feedback after the last question.</p>}
            <p>Runs are local. {!builtIn && "Submitting sends your solution and explanation for feedback. "}Python supports a subset of the language.</p>
            {followUp && <p>Your previous code is here for reference. Explain your reasoning or change the code to submit a revision.</p>}
          </div>}
        </div>
        {isCoding && <Suspense fallback={<p role="status">Opening the editor…</p>}>
          <CodeWorkspace key={`${conversation.length}-${externalRevision}`} draft={coding} disabled={busy}
            onChange={next => saveDraft({ ...session, coding: next })} />
        </Suspense>}
      </div>
      <form onSubmit={submit}>
        {!evaluationPending && (
          <>
            <div className="answer-caption">
              <label htmlFor="interview-answer">{isCoding ? "Explain your approach" : "Your answer"}</label>
              <span>{isCoding ? submission.length + " / 12000 characters" : (answer.trim() ? answer.trim().split(/\s+/).length : 0) + " words"}</span>
            </div>
            <textarea id="interview-answer" rows={isCoding ? 4 : 8} maxLength={12000}
              readOnly={busy} value={answer}
              placeholder={isCoding ? "Explain your choices, edge cases, or complexity. You can also submit pseudocode here." : "Take a moment to think, then write your answer…"}
              onChange={event => saveDraft({ ...session, answer: event.target.value })}
              onKeyDown={event => {
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.currentTarget.form.requestSubmit();
                }
              }} />
          </>
        )}
        {tooLong && <p role="alert" className="error">Shorten the combined code and explanation to 12,000 characters.</p>}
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

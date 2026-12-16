import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useOutletContext } from "react-router-dom";
import { api, requestError } from "../config";
import { settingsFor, titleFor } from "../interviews";
import "./InterviewSession.css";

export default function InterviewSession() {
  const { state } = useLocation();
  const { draft, saveDraft, storageAvailable, setLatestReport } = useOutletContext();
  const session = draft || state;
  const [reportPath, setReportPath] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const request = useRef(null);
  const heading = useRef(null);
  useEffect(() => () => request.current?.abort(), []);

  if (reportPath) return <Navigate to={reportPath} replace />;
  if (!session?.firstQuestion) return <Navigate to="/interview" replace />;

  const { currentQuestion = session.firstQuestion, answer = "", questionNumber = 1,
    conversation = [], followUp = false, evaluationPending = false, interviewId } = session;
  const settings = settingsFor(session);
  const busy = Boolean(status);

  async function evaluate(turns, signal) {
    setStatus("Preparing feedback on your answers…");
    const { data } = await api.post("/interview/evaluate", {
      ...settings, interviewId, conversation: turns,
    }, { signal, timeout: 110000 });
    if (!data.result) throw new Error("Missing feedback");
    const reportId = data.interviewId || interviewId;
    // Keep the transcript out of browser history. Reloads read the saved report by ID.
    setLatestReport({ ...data.result, ...settings, conversation: turns, _id: reportId });
    setReportPath(reportId ? `/history/${reportId}` : "/interview-result");
    saveDraft(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (request.current || (!evaluationPending && !answer.trim())) return;
    const controller = new AbortController();
    request.current = controller;
    setError("");
    try {
      if (evaluationPending) {
        await evaluate(conversation, controller.signal);
        return;
      }
      setStatus("Reviewing your answer…");
      const { data } = await api.post("/interview/answer", {
        ...settings, currentQuestion, answer, questionNumber, followUp, conversation,
        resumeText: session.resumeText,
      }, { signal: controller.signal, timeout: 110000 });

      const turns = [...conversation, { question: currentQuestion, answer, questionNumber, followUp }];
      if (data.type === "END_INTERVIEW") {
        saveDraft({ ...session, conversation: turns, answer: "", evaluationPending: true });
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
    <main className="session-paper">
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
      <form onSubmit={submit}>
        <div aria-live="polite">
          <p className="session-position">Question {questionNumber} of {settings.totalQuestions}{followUp && " · Follow-up"}</p>
          <h2 ref={heading} tabIndex={-1}>{evaluationPending ? "Your answers are ready for review." : currentQuestion}</h2>
        </div>
        {!evaluationPending && (
          <>
            <div className="answer-caption">
              <label htmlFor="interview-answer">Your answer</label>
              <span>{answer.trim() ? answer.trim().split(/\s+/).length : 0} words</span>
            </div>
            <textarea id="interview-answer" rows={8} maxLength={12000}
              readOnly={busy} value={answer} className={session.interviewType === "DSA" ? "code-answer" : ""}
              placeholder={session.interviewType === "DSA" ? "Write your approach or pseudocode…" : "Take a moment to think, then write your answer…"}
              onChange={event => saveDraft({ ...session, answer: event.target.value })}
              onKeyDown={event => {
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.currentTarget.form.requestSubmit();
                }
              }} />
          </>
        )}
        {error && <p role="alert" className="error">{error}</p>}
        <div className="submit-row">
          <span role="status">{status || (storageAvailable
            ? "Draft saved in this tab" : "Storage unavailable. Keep this page open.")}</span>
          <button className="ink-link" disabled={busy || (!evaluationPending && !answer.trim())}>
            {evaluationPending ? "Get feedback" : "Submit answer →"}
          </button>
        </div>
      </form>
      {conversation.length > 0 && (
        <details className="previous-answers">
          <summary>Previous answers ({conversation.length})</summary>
          {conversation.map((turn, index) => (
            <div key={index}><h3>{turn.question}</h3><p>{turn.answer}</p></div>
          ))}
        </details>
      )}
    </main>
  );
}

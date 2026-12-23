import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useOutletContext } from "react-router-dom";
import { FiBookOpen, FiChevronDown, FiMic, FiPause, FiRadio, FiSquare, FiVolume2 } from "react-icons/fi";
import InterviewMode from "../components/InterviewMode";
import { useInterviewVoice } from "../useInterviewVoice";
import { api, requestError } from "../config";
import { questionHistory, requestFeedback, settingsFor, titleFor } from "../interviews";
import { practiceTarget } from "../companies";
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
  if (answer.trim()) return "Only the text in your answer will be submitted.";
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
      {builtIn && <p className="built-in-note">Live questions were unavailable. This set uses a fixed level, skips follow-ups and requests feedback at the end.</p>}
    </>
  );
}

function Dictation({ voice, answer, busy }) {
  const { phase, notice, recording } = voice;
  const status = {
    starting: "Allow microphone access if your browser asks.",
    listening: "Listening… Stop to edit your answer.",
    stopping: "Finishing your transcript…",
  };
  if (!voice.dictation) return (
    <p className="voice-hint" role="status">{notice && notice + " "}Speech input is unavailable here. Type your answer or use your keyboard’s microphone.</p>
  );
  return (
    <div className="dictation">
      <button type="button" className="mic-control" aria-controls="interview-answer" aria-describedby="voice-status"
        disabled={busy || phase === "stopping" || (!recording && answer.length >= 12000)}
        onClick={() => recording ? voice.stop() : voice.listen(answer)}>
        {recording
          ? <><FiSquare aria-hidden="true" /> Stop speaking</>
          : <><FiMic aria-hidden="true" /> {answer.trim() ? "Continue speaking" : "Start speaking"}</>}
      </button>
      <p className="voice-hint" role="status" id="voice-status">
        {status[phase] || notice || "Your browser may process speech online. You can edit the transcript before submitting."}
      </p>
    </div>
  );
}

export default function InterviewSession() {
  const { state } = useLocation();
  const { draft, saveDraft, storage, externalRevision, setLatestReport } = useOutletContext();
  const session = draft || state;
  const voice = useInterviewVoice(session, saveDraft, externalRevision);
  const [reportPath, setReportPath] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const request = useRef(null);
  const heading = useRef(null);
  const answerField = useRef(null);
  useEffect(() => {
    const field = answerField.current;
    if (voice.recording && field) field.scrollTop = field.scrollHeight;
  }, [voice.recording, session?.answer]);
  useEffect(() => () => request.current?.abort(), [externalRevision]);

  if (reportPath) return <Navigate to={reportPath} replace />;
  if (!session?.firstQuestion) return <Navigate to="/interview" replace />;

  const { currentQuestion = session.firstQuestion, answer = "", questionNumber = 1,
    conversation = [], followUp = false, evaluationPending = false, interviewId } = session;
  const settings = settingsFor(session);
  const currentDifficulty = session.currentDifficulty || settings.difficulty;
  const previousDifficulty = conversation.at(-1)?.difficulty;
  const focus = settings.adaptive ? session.focus : undefined;
  const busy = Boolean(status);
  const isCoding = settings.interviewType === "DSA" && !evaluationPending;
  const builtIn = isCoding && session.builtInQuestions;
  const coding = session.coding || {};
  const problem = isCoding ? interviewProblem(session) : undefined;
  const submission = interviewAnswer(session);
  const tooLong = submission.length > 12000;
  const canSubmit = evaluationPending || (!voice.recording && submission.trim().length > 0 && !tooLong);
  const includesCode = isCoding && submission !== answer;

  function changeMode(answerMode) {
    voice.cancel();
    saveDraft({ ...session, answerMode });
    if (answerMode === "voice") voice.read(currentQuestion);
  }

  async function evaluate(sessionToGrade, signal) {
    setStatus("Preparing feedback on your answers…");
    const { report, pending } = await requestFeedback(api, sessionToGrade, signal);
    signal.throwIfAborted();
    if (pending) {
      saveDraft(pending);
      return;
    }
    // Keep the transcript out of browser history. Reloads read the saved report by ID.
    setLatestReport(report);
    setReportPath(report._id ? `/history/${report._id}` : "/interview-result");
    saveDraft(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (request.current || !canSubmit) return;
    voice.cancel();
    const controller = new AbortController();
    request.current = controller;
    setError("");
    try {
      if (evaluationPending) {
        await evaluate(session, controller.signal);
        return;
      }
      let data;
      if (builtIn) {
        data = nextBuiltInQuestion(builtIn, questionNumber);
      } else if (followUp && questionNumber === settings.totalQuestions) {
        // There can be no further question. Send the full transcript directly.
        data = { type: "END_INTERVIEW" };
      } else {
        setStatus("Reviewing your answer…");
        const response = await api.post("/interview/answer", {
          ...settings, difficulty: currentDifficulty, focus, currentQuestion, answer: submission, questionNumber, followUp,
          conversation: questionHistory(conversation),
          resumeText: session.resumeText,
        }, { signal: controller.signal });
        controller.signal.throwIfAborted();
        data = response.data;
      }

      const turns = [...conversation, { question: currentQuestion, answer: submission, questionNumber, followUp,
        ...(settings.adaptive && { difficulty: currentDifficulty }) }];
      if (data.type === "END_INTERVIEW") {
        const pending = { ...session, conversation: turns, answer: "", evaluationPending: true,
          coding: undefined, previousCode: undefined, samples: undefined };
        saveDraft(pending);
        await evaluate(pending, controller.signal);
        return;
      }
      if (!data.nextQuestion || !["NEXT_QUESTION", "FOLLOW_UP"].includes(data.type)) {
        throw new Error("Missing question");
      }
      saveDraft({
        ...session, conversation: turns, answer: "", currentQuestion: data.nextQuestion,
        questionNumber: data.type === "NEXT_QUESTION" ? questionNumber + 1 : questionNumber,
        followUp: data.type === "FOLLOW_UP",
        currentDifficulty: settings.adaptive && data.type === "NEXT_QUESTION"
          ? data.nextDifficulty || currentDifficulty : currentDifficulty,
        coding: isCoding && data.type === "FOLLOW_UP" ? coding : coding.language ? { language: coding.language } : undefined,
        samples: data.type === "FOLLOW_UP" ? session.samples : data.samples,
        previousCode: isCoding && data.type === "FOLLOW_UP" ? activeCode(coding, problem) : undefined,
      });
      heading.current?.focus();
      window.scrollTo(0, 0);
      if (voice.active) voice.read(data.nextQuestion);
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
        <div className="session-title">
          <h1>{titleFor(session)}</h1>
          <p>{settings.company && <strong>{practiceTarget(settings)} · </strong>}
            {currentDifficulty} · {settings.experience}{settings.adaptive && " · Adaptive"}</p>
        </div>
        <div className="session-actions">
          {!evaluationPending && <InterviewMode compact disabled={busy}
            mode={voice.active ? "voice" : "text"} onChange={changeMode} />}
          <Link className="quiet pause-session" to="/dashboard">
            {isCoding && <FiPause aria-hidden="true" />} Pause &amp; exit
          </Link>
        </div>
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
            {voice.active && voice.playback && (
              <button type="button" className="read-question" disabled={busy || voice.recording}
                onClick={() => voice.phase === "reading" ? voice.cancel() : voice.read(currentQuestion)}>
                {voice.phase === "reading"
                  ? <><FiSquare aria-hidden="true" /> Stop reading</>
                  : <><FiVolume2 aria-hidden="true" /> Read aloud</>}
              </button>
            )}
            {isCoding && <span className="question-source">
              {builtIn ? <><FiBookOpen aria-hidden="true" /> Built-in</> : <><FiRadio aria-hidden="true" /> Gemini</>}
            </span>}
          </div>
          {settings.adaptive && !evaluationPending && (
            <p className="adaptive-progress">
              {focus ? <>Focus on <strong>{focus}</strong></> : "Adapting to your answers"}
              {previousDifficulty && previousDifficulty !== currentDifficulty &&
                <> · Level changed from {previousDifficulty} to {currentDifficulty}</>}
            </p>
          )}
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
            {voice.active && <Dictation voice={voice} answer={answer} busy={busy} />}
            <div className="answer-caption">
              <label htmlFor="interview-answer">{isCoding ? (followUp ? "Answer the follow-up" : "Explain your approach") : "Your answer"}</label>
              <span>{isCoding ? "Total " + submission.length.toLocaleString() + " / 12,000" : (answer.trim() ? answer.trim().split(/\s+/).length : 0) + " words"}</span>
            </div>
            <textarea id="interview-answer" ref={answerField} form="session-response" rows={isCoding ? 4 : 8} maxLength={12000}
              aria-describedby={isCoding || tooLong ? "submission-help" : undefined}
              readOnly={busy || voice.recording} value={answer}
              placeholder={voice.active && voice.dictation
                ? "Your words will appear here. You can also type…"
                : !isCoding ? "Take a moment to think, then write your answer…" : followUp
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
        {evaluationPending && session.separateReportId && (
          <p role="status">
            The saved report doesn’t match these answers. You can grade them separately.{" "}
            <Link className="quiet" to={`/history/${interviewId}`}>View original report</Link>
          </p>
        )}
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
              {!evaluationPending ? "Submit answer →" : session.separateReportId ? "Grade separately →" : "Get feedback"}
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

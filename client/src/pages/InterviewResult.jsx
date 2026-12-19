import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useOutletContext } from "react-router-dom";
import { dateFor, settingsFor, titleFor } from "../interviews";
import { practiceTarget } from "../companies";
import "./InterviewResult.css";

function Revision({ index }) {
  const [editing, setEditing] = useState(false);
  const [revision, setRevision] = useState("");
  const id = "revision-" + index;
  return (
    <div className="revision">
      <button type="button" className="quiet" aria-expanded={editing} aria-controls={id}
        onClick={() => setEditing(open => !open)}>
        {editing ? "Hide draft" : revision.trim() ? "Continue rewriting" : "Try this answer again"}
      </button>
      <div id={id} hidden={!editing}>
        <label className="field-label" htmlFor={id + "-answer"}>Revised answer</label>
        <textarea id={id + "-answer"} value={revision} onChange={event => setRevision(event.target.value)}
          placeholder="Use the feedback to make your answer more specific…" rows={5} />
        <p>This draft stays on this page. Print or save a PDF to keep it with your original answer.</p>
      </div>
      {revision.trim() && <div className="printed-revision"><h3>Revised answer</h3><p>{revision}</p></div>}
    </div>
  );
}

function reviewAnswer(questionNumber) {
  const entry = document.getElementById("question-" + questionNumber);
  if (!entry) return;
  entry.open = true;
  entry.querySelector("summary").focus({ preventScroll: true });
  entry.scrollIntoView({ block: "start" });
}

function Transcript({ interview }) {
  const turns = interview.conversation;
  const section = useRef(null);
  useEffect(() => {
    let collapsed = [];
    const expand = () => {
      collapsed = section.current?.querySelectorAll("details:not([open])") || [];
      collapsed.forEach(item => { item.open = true; });
    };
    const restore = () => collapsed.forEach(item => { item.open = false; });
    window.addEventListener("beforeprint", expand);
    window.addEventListener("afterprint", restore);
    return () => {
      window.removeEventListener("beforeprint", expand);
      window.removeEventListener("afterprint", restore);
    };
  }, []);
  if (!turns?.length) return null;
  return (
    <section ref={section} className="transcript">
      <h2>Questions &amp; answers</h2>
      {turns.map((turn, index) => (
        <details key={index} open={index === 0} id={turn.followUp ? undefined : "question-" + (turn.questionNumber || index + 1)}>
          <summary>
            <span>{turn.followUp ? "Follow-up" : `Q${turn.questionNumber || index + 1}`}{turn.difficulty && " · " + turn.difficulty}</span>
            {turn.question}
          </summary>
          <div className="answer-copy">
            <h3>Your answer</h3>
            <p className={interview.interviewType === "DSA" ? "code-answer" : ""}>{turn.answer}</p>
            {interview.answerNotes?.[index] && (
              <div className="answer-note">
                <h3>Coaching note</h3>
                <p>{interview.answerNotes[index]}</p>
              </div>
            )}
            <Revision index={index} />
          </div>
        </details>
      ))}
    </section>
  );
}

export default function InterviewResult({ interview }) {
  const { state } = useLocation();
  const { user, latestReport } = useOutletContext();
  const result = interview || latestReport || (state?.owner === user.id || !state?.owner ? state?.result : null);
  if (!result) return <Navigate to="/history" replace />;
  const skills = [
    [result.interviewType === "HR" && result.totalQuestions ? "Relevance" : "Technical", result.technicalScore],
    ["Problem solving", result.problemSolvingScore],
    ["Communication", result.communicationScore],
    ["Confidence", result.confidenceScore],
  ];

  return (
    <main className="report wrap">
      <nav className="report-nav" aria-label="Report actions">
        <Link className="quiet" to={{ pathname: "/history", search: state?.historySearch || "" }}>← Interview history</Link>
        <button className="quiet" onClick={() => window.print()}>Print / save PDF</button>
      </nav>
      <header className="spread-heading">
        <div>
          <h1>{result.interviewType ? titleFor(result) : "Interview notes"}</h1>
          <p>{[practiceTarget(result), dateFor(result.createdAt), result.adaptive ? "Adaptive" : result.difficulty, result.experience,
            result.totalQuestions && result.totalQuestions + " questions"].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="overall"><span>Overall score</span><strong>{result.overallScore}</strong> / 100</div>
      </header>
      {result.adaptive && (
        <div className="level-history">
          <strong>{result.focus ? "Focus on " + result.focus : "Adaptive round"}</strong>
          <span>{result.conversation?.filter(turn => !turn.followUp).map(turn => turn.difficulty).join(" → ")}</span>
        </div>
      )}
      <section className="score-breakdown">
        <div>
          <h2>Interviewer feedback</h2>
          <p>{result.feedback || "No written feedback available."}</p>
        </div>
        <dl>
          {skills.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt><dd>{value ?? "—"}</dd>
              <dd className="skill-bar" aria-hidden="true"><span style={{ width: (value || 0) + "%" }} /></dd>
            </div>
          ))}
        </dl>
      </section>
      {result.company && result.companyNote && (
        <section className="company-note">
          <h2>For your next {result.company} practice</h2>
          <p>{result.companyNote}</p>
        </section>
      )}
      {result.topicScores?.length > 0 && (
        <section className="topic-review">
          <h2>Skills in this round</h2>
          <ul>
            {result.topicScores.map(item => (
              <li key={item.topic}>
                <span>{item.topic}</span>
                <button type="button" className="quiet" onClick={() => reviewAnswer(item.questionNumber)}
                  aria-label={`Review question ${item.questionNumber} for ${item.topic}`}>
                  Q{item.questionNumber}
                </button>
                <strong>{item.score} / 100</strong>
              </li>
            ))}
          </ul>
          <p>Gemini estimated these scores from your answers. Select a question number to review your answer.</p>
        </section>
      )}
      <div className="report-notes">
        <section>
          <h2>What worked</h2>
          <ul>{result.strengths?.map((point, i) => <li key={i}>{point}</li>)}</ul>
        </section>
        <section>
          <h2>What to practice</h2>
          <ul>{result.improvements?.map((point, i) => <li key={i}>{point}</li>)}</ul>
        </section>
      </div>
      <Transcript key={result._id} interview={result} />
      <div className="report-nav">
        <Link to="/dashboard" className="quiet">Practice journal</Link>
        <Link className="ink-link" to="/interview" state={result.interviewType ? { settings: settingsFor(result) } : null}>
          {result.interviewType ? "Practice again →" : "New interview →"}
        </Link>
      </div>
    </main>
  );
}

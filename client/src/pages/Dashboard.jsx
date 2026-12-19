import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { api } from "../config";
import { dateFor, settingsFor, titleFor } from "../interviews";
import InterviewList from "../components/InterviewList";
import ResumeDraft from "../components/ResumeDraft";
import LearningPlan from "../components/LearningPlan";
import "./Dashboard.css";

function Progress({ recent }) {
  return (
    <figure className="journal-chart">
      <figcaption>Recent scores <span>out of 100</span></figcaption>
      <div className="score-bars">
        {recent.slice().reverse().map(interview => (
          <Link key={interview._id} to={`/history/${interview._id}`}
            aria-label={`${titleFor(interview)}, ${dateFor(interview.createdAt)}, score ${interview.overallScore}`}>
            <strong>{interview.overallScore}</strong>
            <span style={{ height: interview.overallScore + "%" }} />
            <time>{new Date(interview.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time>
          </Link>
        ))}
      </div>
    </figure>
  );
}

export default function Dashboard() {
  const { user, signOut, draft } = useOutletContext();
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/interview/dashboard", { signal: controller.signal })
      .then(({ data }) => {
        if (!data?.analytics || !Array.isArray(data.recentInterviews)) throw new Error("Missing scores");
        setDashboard(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Your scores could not be loaded.");
      });
    return () => controller.abort();
  }, [attempt]);

  const stats = dashboard?.analytics;
  const recent = dashboard?.recentInterviews || [];
  const latest = recent[0];

  return (
    <main className="journal wrap">
      <div className="spread-heading">
        <h1>Practice journal</h1>
        <div className="journal-actions">
          <Link to="/coding" className="quiet">Coding practice</Link>
          <Link to="/interview" className="ink-link">New interview <span aria-hidden="true">→</span></Link>
        </div>
      </div>
      <ResumeDraft />
      {!dashboard && !error && <p className="journal-status" role="status">Loading your scores…</p>}
      {error && <div className="journal-status" role="alert">{error}{" "}
        <button className="quiet" onClick={() => { setError(""); setAttempt(attempt + 1); }}>Try again</button>
      </div>}
      {stats && (latest ? (
        <>
          <dl className="statistics">
            <div><dt>Interviews</dt><dd>{stats.totalInterviews}</dd></div>
            <div><dt>Average score</dt><dd>{stats.averageScore}</dd></div>
            <div><dt>Personal best</dt><dd>{stats.highestScore}</dd></div>
            <div><dt>Latest score</dt><dd>{stats.latestScore}</dd></div>
          </dl>
          <LearningPlan profiles={dashboard.learning} />
          <div className="journal-insight">
            <section>
              <h2>For your next interview</h2>
              <p>{latest.improvements?.[0] || "Revisit your last answers and try a more specific example."}</p>
              <Link to="/interview" state={{ settings: settingsFor(latest) }} className="quiet">
                Repeat last setup →
              </Link>
            </section>
            <Progress recent={recent} />
          </div>
          <section>
            <div className="list-heading">
              <h2>Recent interviews</h2>
              <Link to="/history" className="quiet">View history</Link>
            </div>
            <InterviewList interviews={recent} />
          </section>
        </>
      ) : (
        <div className="first-interview">
          <h2>{draft ? "Finish your first interview" : "Start with three questions"}</h2>
          <p>{draft ? "Resume the interview above to get your first score and feedback."
            : "Completed interviews appear here with your scores, answers and feedback."}</p>
          {!draft && <>
            <Link to="/interview" state={{ settings: { totalQuestions: 3 } }} className="quiet">Set up a short interview →</Link>
            <p>Choose adaptive learning to let the questions adjust to your answers. Your first report will show which skills to practice next.</p>
          </>}
        </div>
      ))}
      <div className="account-row">
        <span>{user.email}</span>
        <button className="quiet" onClick={() => signOut().catch(() => setLogoutError("Could not sign out. Try again."))}>
          Sign out
        </button>
        {logoutError && <p className="error" role="alert">{logoutError}</p>}
      </div>
    </main>
  );
}

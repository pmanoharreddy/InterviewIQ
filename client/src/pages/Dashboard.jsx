import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { api } from "../config";
import { FiArrowUpRight, FiCode } from "react-icons/fi";
import { dateFor, formats, settingsFor, titleFor } from "../interviews";
import InterviewList from "../components/InterviewList";
import ResumeDraft from "../components/ResumeDraft";
import LearningPlan from "../components/LearningPlan";
import "./Dashboard.css";

function Progress({ recent }) {
  const scores = recent.slice().reverse();
  // Each link takes up a full column, with the point at its center.
  const points = scores.map(({ overallScore }, i) =>
    ((i + 0.5) * 100 / scores.length) + "," + (100 - overallScore)).join(" ");
  return (
    <figure className="journal-chart">
      <figcaption>Recent scores <span>Last {scores.length} interviews</span></figcaption>
      <div className="score-plot">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
        {scores.map(interview => {
          const { _id, overallScore, createdAt } = interview;
          const label = titleFor(interview) + ", " + dateFor(createdAt) + ", " + overallScore + " out of 100";
          return (
            <Link key={_id} to={"/history/" + _id} title={label} aria-label={label}>
              <strong style={{ bottom: overallScore + "%" }}>{overallScore}</strong>
              <time dateTime={createdAt}>{new Date(createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time>
            </Link>
          );
        })}
      </div>
    </figure>
  );
}

function ScoreSummary({ stats, recent }) {
  const latest = recent[0];
  const change = recent.length > 1 ? latest.overallScore - recent[1].overallScore : null;
  return (
    <div className="journal-overview">
      <section className="journal-score" aria-label="Interview statistics">
        <Link to={"/history/" + latest._id}>
          Latest score <FiArrowUpRight aria-hidden="true" />
        </Link>
        <div className="latest-score">
          <strong>{stats.latestScore}</strong><span>/ 100</span>
          {change !== null && <small>{change === 0 ? "Same as last time" :
            `${change > 0 ? "+" : ""}${change} ${Math.abs(change) === 1 ? "point" : "points"} since last time`}</small>}
        </div>
        <dl className="statistics">
          <div><dt>Interviews</dt><dd>{stats.totalInterviews}</dd></div>
          <div><dt>Average</dt><dd>{stats.averageScore}</dd></div>
          <div><dt>Personal best</dt><dd>{stats.highestScore}</dd></div>
        </dl>
      </section>
      {recent.length > 1 ? <Progress recent={recent} /> : (
        <div className="first-score">
          <h2>Your first report</h2>
          <p>{titleFor(latest)} · {dateFor(latest.createdAt)}</p>
          <Link to={"/history/" + latest._id} className="quiet">Review your answers →</Link>
        </div>
      )}
    </div>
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
          <Link to="/coding" className="journal-code"><FiCode aria-hidden="true" /> Coding practice</Link>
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
          <ScoreSummary stats={stats} recent={recent} />
          <LearningPlan profiles={dashboard.learning} />
          <aside className="journal-insight">
            <div>
              <strong>From your last interview</strong>
              <p>{latest.improvements?.[0] || "Review your answers and try a more specific example."}</p>
            </div>
            <Link to="/interview" state={{ settings: settingsFor(latest) }} className="quiet">Repeat last setup →</Link>
          </aside>
          <section>
            <div className="list-heading">
              <h2>Recent interviews</h2>
              <Link to="/history" className="quiet">View history</Link>
            </div>
            <InterviewList interviews={recent} />
          </section>
        </>
      ) : (
        draft ? <p className="journal-status">Finish your interview to see your first score and feedback here.</p> :
          <section className="first-session">
            <div>
              <h2>Start with three questions</h2>
              <p>Pick a format for a short interview. Your scores and feedback will appear here.</p>
            </div>
            <div>
              {Object.entries(formats).map(([interviewType, label]) => (
                <Link key={interviewType} to="/interview" state={{ settings: { interviewType, totalQuestions: 3 } }}>
                  {label} <FiArrowUpRight aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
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

import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useOutletContext, useParams } from "react-router-dom";
import { api, requestError } from "../config";
import InterviewResult from "./InterviewResult";

function SavedReport({ id }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get("/interview/history/" + encodeURIComponent(id), { signal: controller.signal })
      .then(({ data }) => {
        if (!data.interview) throw new Error("Missing interview");
        setReport(data.interview);
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(requestError(err, "Could not open this interview."));
      });
    return () => controller.abort();
  }, [id]);

  if (error) return (
    <main className="page-message">
      <p role="alert">{error}</p>
      <Link to="/history" className="quiet">Back to history</Link>
    </main>
  );
  if (!report) return <p className="page-message" role="status">Loading your interview…</p>;
  return <InterviewResult interview={report} />;
}

export default function InterviewDetails() {
  const { id } = useParams();
  const { latestReport } = useOutletContext();
  const { state } = useLocation();
  if (id && latestReport?._id === id) {
    return <InterviewResult interview={latestReport} />;
  }
  const interviewId = id || state?.interview?._id;
  if (!interviewId) return <Navigate to="/history" replace />;
  return <SavedReport key={interviewId} id={interviewId} />;
}

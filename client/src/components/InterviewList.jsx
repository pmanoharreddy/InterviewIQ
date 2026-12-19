import { Link, useLocation } from "react-router-dom";
import { dateFor, titleFor } from "../interviews";
import { practiceTarget } from "../companies";
import "./InterviewList.css";

export default function InterviewList({ interviews }) {
  const { search } = useLocation();
  return (
    <ul className="interview-list">
      {interviews.map(interview => (
        <li key={interview._id}>
          <Link to={`/history/${interview._id}`} state={{ historySearch: search }}>
            <div>
              <strong>{titleFor(interview)}</strong>
              <p>{[practiceTarget(interview), interview.adaptive ? "Adaptive · " + (interview.focus || interview.difficulty) : interview.difficulty, interview.experience,
                interview.totalQuestions && `${interview.totalQuestions} questions`].filter(Boolean).join(" · ")}</p>
            </div>
            <time dateTime={interview.createdAt}>{dateFor(interview.createdAt)}</time>
            <span className="row-score">{interview.overallScore}<small>/100</small></span>
            <span aria-hidden="true">↗</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

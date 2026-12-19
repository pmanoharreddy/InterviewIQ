import { Link } from "react-router-dom";
import { questions } from "../practiceQuestions";
import "./Features.css";

const formats = [
  ["Technical", "Choose a role and an optional target company to practice debugging and design decisions."],
  ["Algorithms", "Explain your approach to a data structures problem and weigh the trade-offs."],
  ["Behavioral", "Practice telling a specific story about teamwork, conflict, or a difficult decision."],
  ["Resume", "Bring a PDF of your resume and field questions about the work you’ve actually done."],
];

export default function Features() {
  return (
    <section className="formats wrap" id="features" aria-labelledby="formats-heading">
      <h2 id="formats-heading">Practice formats</h2>
      <dl>{formats.map(([name, description]) => (
        <div key={name}>
          <dt><Link to={`/practice?question=${questions.findIndex(q => q.format === name) + 1}`}
            aria-label={`Try a sample ${name.toLowerCase()} question`}>{name} <span aria-hidden="true">↗</span></Link></dt>
          <dd>{description}</dd>
        </div>
      ))}</dl>
    </section>
  );
}

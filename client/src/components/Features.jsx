import { Link } from "react-router-dom";
import { questions } from "../practiceQuestions";
import "./Features.css";

const formats = [
  ["Technical", "Debug a problem or explain a design decision for your target role."],
  ["Algorithms", "Write code, test it and explain the trade-offs."],
  ["Behavioral", "Tell a story about teamwork, conflict or a difficult decision."],
  ["Resume", "Walk through a project and explain what you contributed."],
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

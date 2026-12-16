import { useState } from "react";
import "./QuestionDeck.css";

import { Link } from "react-router-dom";
import { questions } from "../practiceQuestions";

export default function QuestionDeck() {
  const [index, setIndex] = useState(0);
  const { format, prompt } = questions[index];
  const move = offset => setIndex(current => (current + offset + questions.length) % questions.length);

  return (
    <section className="question-file" aria-label="Sample interview questions">
      <div className="file-tab">Question file</div>
      <div className="file-body">
        <div className="file-card" aria-live="polite" aria-atomic="true">
          <div className="file-meta"><span>{format}</span><span>0{index + 1} / 0{questions.length}</span></div>
          <p className="file-question">{prompt}</p>
          <div className="file-ruling" aria-hidden="true" />
        </div>
        <div className="file-controls">
          <Link to={`/practice?question=${index + 1}`}>Try this question ↗</Link>
          <div>
            <button type="button" aria-label="Previous sample question" onClick={() => move(-1)}>←</button>
            <button type="button" aria-label="Next sample question" onClick={() => move(1)}>→</button>
          </div>
        </div>
      </div>
    </section>
  );
}

import "./HowItWorks.css";

export default function HowItWorks() {
  return (
    <section className="session-guide" id="how-it-works" aria-labelledby="guide-heading">
      <div className="wrap">
        <h2 id="guide-heading">Inside a session</h2>
        <ol>
          <li><strong>Choose a focus</strong><p>Pick a format and difficulty, then choose 3, 5 or 10 questions.</p></li>
          <li><strong>Talk it through</strong><p>Speak or type your answer. The AI interviewer may ask a follow-up.</p></li>
          <li><strong>Review your answers</strong><p>Check your scores and revisit each answer alongside its feedback.</p></li>
        </ol>
      </div>
    </section>
  );
}

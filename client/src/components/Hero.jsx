import { Link } from "react-router-dom";
import QuestionDeck from "./QuestionDeck";
import "./Hero.css";

export default function Hero() {
  return (
    <section className="hero wrap" id="home">
      <div>
        <h1>Before the<br /><em>interview.</em></h1>
        <p>Practice questions about your role or resume. Answer by voice or text, then review your feedback.</p>
        <div className="hero-actions">
          <Link to="/signup" className="ink-link">Start an interview <span aria-hidden="true">→</span></Link>
          <Link to="/practice" className="quiet">Practice without signing in</Link>
        </div>
      </div>
      <QuestionDeck />
    </section>
  );
}

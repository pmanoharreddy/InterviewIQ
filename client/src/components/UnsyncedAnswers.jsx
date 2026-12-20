import { languages } from "../coding/solution";

export default function UnsyncedAnswers({ answers, finished = false }) {
  return (
    <details className="unsynced-answers">
      <summary>Review unsynced answers from this tab</summary>
      <p>{finished
        ? "These edits didn’t reach the server in time and weren’t graded. Copy any code you want to keep before leaving this report."
        : "Another version was saved on the server. Your local copy is shown here so you can compare and copy your work."}</p>
      {answers.map((answer, i) => (
        <section key={i}>
          <strong>Problem {i + 1} · {languages[answer.language]}{answer.flagged && " · Flagged"}</strong>
          {Object.entries(languages).map(([key, name]) => answer[key] && (
            <pre key={key}>{name}{"\n"}{answer[key]}</pre>
          ))}
        </section>
      ))}
    </details>
  );
}

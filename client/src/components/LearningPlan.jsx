import { useState } from "react";
import { Link } from "react-router-dom";
import { settingsFor, titleFor } from "../interviews";
import "./LearningPlan.css";

function SkillRow({ skill, focus }) {
  const { name, count, score, change } = skill;
  const delta = change == null ? "—" : change > 0 ? "+" + change : String(change);
  return (
    <li className={focus ? "focus-skill" : undefined}>
      <span>{name}<small>{count} {count === 1 ? "score" : "scores"}</small></span>
      <span className="learning-track" aria-hidden="true"><span style={{ width: score + "%" }} /></span>
      <strong>{score}</strong>
      <span className="skill-change" aria-label={change == null ? "No previous score" : delta + " points since the previous score"}>
        {delta}
      </span>
    </li>
  );
}

export default function LearningPlan({ profiles }) {
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const profile = profiles?.[selected] || profiles?.[0];
  if (!profile?.skills?.length) return null;
  const { focus, skills } = profile;
  const { score, count } = skills[0];
  const settings = { ...settingsFor(profile), adaptive: true, totalQuestions: 3 };

  return (
    <section className="learning-plan" aria-labelledby="learning-title">
      <div className="learning-prompt">
        <div className="learning-format">
          <span>Adaptive learning</span>
          {profiles.length === 1 ? <strong>{titleFor(profile)}</strong> : (
            <select aria-label="View skills for" value={selected} onChange={event => {
              setSelected(Number(event.target.value));
              setExpanded(false);
            }}>
              {profiles.map((item, i) => <option key={i} value={i}>{titleFor(item)}</option>)}
            </select>
          )}
        </div>
        <h2 id="learning-title" aria-live="polite">{focus}</h2>
        <p>
          {count === 1
            ? <>Your first score here was {score}/100. </>
            : <>Your lowest average was {score}/100 across {count} recent interviews. </>}
          Try three questions that adapt to your answers.
        </p>
        <Link className="ink-link" to="/interview" state={{ settings, focusPreview: focus }}>
          Practice my weak areas <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className="learning-breakdown">
        <div className="learning-labels">
          <span>Skill</span><span>Avg. / 100</span><span>Change</span>
        </div>
        <ul id="learning-skills">
          {(expanded ? skills : skills.slice(0, 5)).map(skill =>
            <SkillRow key={skill.name} skill={skill} focus={skill.name === focus} />)}
        </ul>
        <p>Change compares the last two scores for each skill. A dash means it was scored once.</p>
        {skills.length > 5 && (
          <button type="button" className="quiet" aria-expanded={expanded} aria-controls="learning-skills"
            onClick={() => setExpanded(!expanded)}>
            {expanded ? "Show fewer skills" : "Show all " + skills.length + " skills"}
          </button>
        )}
      </div>
    </section>
  );
}

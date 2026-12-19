import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import ResumeDraft from "../components/ResumeDraft";
import InterviewMode from "../components/InterviewMode";
import { api, requestError, serviceUnavailable } from "../config";
import { builtInInterview } from "../coding/interviewQuestions";
import { formats } from "../interviews";
import { companyProfiles } from "../companies";
import "./Interview.css";

const roles = [
  "Software Development Engineer",
  "Frontend Developer", "Backend Developer", "Full Stack Developer", "Java Developer",
  "Data Science", "DevOps", "QA", "Mobile Developer",
];
const experienceLevels = ["Fresher", "0-2 Years", "2-5 Years", "5+ Years"];
const difficultyLevels = ["Easy", "Medium", "Hard"];
const descriptions = {
  Technical: "Explain design choices, debug problems and discuss trade-offs in your role.",
  HR: "Use real stories to show how you work with people and make decisions.",
  DSA: "Run Java, JavaScript or Python in the editor. Try sample tests, add your own inputs and explain your approach.",
  Resume: "Answer questions about your projects, decisions and contributions.",
};

export default function Interview() {
  const { state, search } = useLocation();
  const navigate = useNavigate();
  const { draft, saveDraft, externalRevision } = useOutletContext();
  const format = new URLSearchParams(search).get("format");
  const [settings, setSettings] = useState(() => ({
    interviewType: Object.hasOwn(formats, format) ? format : "Technical",
    role: "", experience: "Fresher",
    difficulty: "Medium", totalQuestions: 10, ...state?.settings,
  }));
  const [answerMode, setAnswerMode] = useState("text");
  const [resume, setResume] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [replaceDraft, setReplaceDraft] = useState(false);
  const technical = settings.interviewType === "Technical";
  const profile = companyProfiles[settings.company];
  const reading = (settings.interviewType === "HR" || settings.interviewType === "Resume")
    ? profile?.valuesUrl || profile?.url : profile?.url;
  const suggestedFocus = state?.settings?.interviewType === settings.interviewType &&
    (!technical || state.settings.role === settings.role) ? state.focusPreview : null;
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), [externalRevision]);

  function change(event) {
    const { name, value, checked } = event.target;
    setError(null);
    if (name === "interviewType") setResume(null);
    const changes = { [name]: name === "totalQuestions" ? Number(value) : name === "adaptive" ? checked : value };
    if ((name === "interviewType" && !settings.company) || (name === "company" && !value && !technical)) changes.role = "";
    setSettings(prev => ({ ...prev, ...changes }));
  }

  function openSession({ question, interviewId, resumeText, builtInQuestions, samples, adaptive, focus }) {
    saveDraft({
      ...settings, answerMode, firstQuestion: question, interviewId, resumeText, builtInQuestions, samples,
      ...(builtInQuestions && { company: undefined, role: "" }),
      adaptive: adaptive === true && !builtInQuestions, focus,
      questionNumber: 1, conversation: [], answer: "",
    });
    navigate("/interview/session", { replace: true });
  }

  async function start(event) {
    event.preventDefault();
    if (request.current || (draft && !replaceDraft)) return;
    if (resume?.size > 5 * 1024 * 1024) {
      setError({ message: "Choose a PDF that is 5 MB or smaller." });
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setError(null);
    setLoading(true);
    let failure;
    try {
      let body = settings;
      if (resume) {
        body = new FormData();
        for (const [key, value] of Object.entries(settings)) body.set(key, value);
        body.set("resume", resume);
      }
      const { data } = await api.post("/interview/start", body, {
        signal: controller.signal,
      });
      controller.signal.throwIfAborted();
      if (typeof data?.question === "string" && data.question.trim() && data.interviewId) {
        if (settings.company && data.company !== settings.company) {
          setError({ message: "The server couldn’t start this company practice. Try again or choose General practice." });
          return;
        }
        openSession(data);
        return;
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      failure = err;
    } finally {
      request.current = null;
      setLoading(false);
    }

    const canUseBuiltIn = settings.interviewType === "DSA" && (!failure || serviceUnavailable(failure));
    // Preserve existing drafts and show any rate-limit retry instructions.
    if (canUseBuiltIn && !draft && !settings.company && failure?.response?.status !== 429) {
      openSession(builtInInterview(settings));
    } else {
      const message = "Could not start the interview. Try again.";
      setError({ message: failure ? requestError(failure, message) : message, canUseBuiltIn });
    }
  }

  function select(name, label, options) {
    return (
      <div>
        <label className="field-label" htmlFor={name}>{label}</label>
        <select required={name !== "role" || technical} name={name} id={name} value={settings[name]} onChange={change}>
          {name === "role" && <option value="">{technical ? "Choose a role" : "Any role"}</option>}
          {options.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>
    );
  }

  return (
    <main className="setup wrap">
      <div className="spread-heading"><h1>New interview</h1><Link className="quiet" to="/dashboard">Back to journal</Link></div>
      <ResumeDraft />
      <form onSubmit={start}>
        <fieldset disabled={loading} className="setup-fields">
          <legend>What would you like to practice?</legend>
          <div className="format-choice">
            {Object.entries(formats).map(([value, label]) => (
              <label key={value}>
                <input type="radio" name="interviewType" value={value}
                  checked={value === settings.interviewType} onChange={change} />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <p className="format-hint">{descriptions[settings.interviewType]}</p>
          {settings.interviewType === "DSA" && <Link className="quiet coding-link" to="/coding">Practice with built-in tests →</Link>}
          <div className={technical || profile ? "target-fields" : undefined}>
            <div>
              <label className="field-label" htmlFor="company">Target company</label>
              <select name="company" id="company" value={settings.company || ""} onChange={change}>
                <option value="">General practice</option>
                {Object.keys(companyProfiles).map(name => <option key={name}>{name}</option>)}
              </select>
            </div>
            {(technical || profile) && select("role", technical ? "Target role" : "Target role (optional)", roles)}
          </div>
          {profile && (
            <div className="company-preview" aria-live="polite">
              <div>
                <strong>{settings.company} practice</strong>
                <a href={reading} target="_blank" rel="noopener noreferrer">About {settings.company} ↗</a>
              </div>
              <p>{profile[settings.interviewType]}</p>
              <small>Original InterviewIQ questions for unofficial practice.</small>
            </div>
          )}
          {settings.interviewType === "Resume" && (
            <div className="resume-input">
              <label className="field-label" htmlFor="resume">Resume PDF</label>
              <input id="resume" required type="file" accept=".pdf,application/pdf" aria-describedby="resume-help"
                onChange={event => { setError(null); setResume(event.target.files[0]); }} />
              <p id="resume-help">Use a text PDF up to 5 MB and 20,000 characters. The extracted text goes to Gemini and stays in this tab with your draft. Remove contact details you don’t want to share.</p>
            </div>
          )}
          <div className="setup-pair">
            {select("experience", "Experience", experienceLevels)}
            {select("difficulty", settings.adaptive ? "Starting difficulty" : "Difficulty", difficultyLevels)}
          </div>
          <div className="adaptive-option">
            <label>
              <input type="checkbox" name="adaptive" checked={Boolean(settings.adaptive)}
                aria-describedby="adaptive-hint" onChange={change} />
              Adaptive learning
            </label>
            <p id="adaptive-hint">
              {settings.adaptive && suggestedFocus
                ? <>Your suggested focus is <strong>{suggestedFocus}</strong>. </>
                : "Use your recent scores to choose a focus. "}
              Each new question can get easier or harder based on your last answer.
              {settings.adaptive && settings.interviewType === "DSA" && " Built-in questions stay at your starting level."}
            </p>
          </div>
        </fieldset>
        <aside className="setup-length">
          <InterviewMode mode={answerMode} onChange={setAnswerMode} disabled={loading} />
          <fieldset disabled={loading} className="length-options">
            <legend>Session length</legend>
            {[3, 5, 10].map(count => (
              <label key={count}>
                <input type="radio" name="totalQuestions" value={count}
                  checked={settings.totalQuestions === count} onChange={change} />
                {count} questions
              </label>
            ))}
          </fieldset>
          <p>Each question can have one follow-up. {settings.interviewType === "Resume"
            ? "Resume drafts stay in this tab only."
            : "Drafts stay in this tab unless you choose to keep one in this browser."}</p>
          {draft && (
            <label className="replace-draft">
              <input type="checkbox" required checked={replaceDraft} disabled={loading}
                onChange={event => setReplaceDraft(event.target.checked)} />
              Replace my unfinished interview when this one starts
            </label>
          )}
          {error && <p className="error" role="alert">{error.message}</p>}
          <button className="ink-link" disabled={loading || (draft && !replaceDraft)}>
            {loading ? "Preparing your first question…" : settings.adaptive ? "Start adaptive interview →" : "Start interview →"}
          </button>
          {loading && <button type="button" className="quiet stop-waiting" onClick={() => request.current?.abort()}>
            Stop waiting
          </button>}
          {error?.canUseBuiltIn ? (
            <button type="button" className="quiet" disabled={draft && !replaceDraft}
              onClick={() => openSession(builtInInterview(settings))}>
              {settings.company ? "Switch to general practice with " : "Start with "}{settings.totalQuestions} built-in questions
            </button>
          ) : error && <Link className="quiet" to="/practice">Try a sample question</Link>}
        </aside>
      </form>
    </main>
  );
}

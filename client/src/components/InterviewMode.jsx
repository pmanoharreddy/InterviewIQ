import { FiEdit3, FiMic } from "react-icons/fi";
import { voiceSupport } from "../voice";
import "./InterviewMode.css";

export default function InterviewMode({ mode, onChange, disabled, compact = false }) {
  const { playback, dictation } = voiceSupport(window);
  const available = playback || dictation;
  let hint = "Read the questions and type your answers.";
  if (!available) hint = "Voice is unavailable in this browser. You can continue with text.";
  else if (!dictation) hint = "Voice reads questions aloud here. For answers, type or use your keyboard’s microphone.";
  else if (mode === "voice") hint = playback
    ? "Hear the questions and speak in English. Review the transcript before you submit."
    : "Read the questions and speak in English. Review the transcript before you submit.";

  return (
    <fieldset className={compact ? "interview-mode compact-mode" : "interview-mode"} disabled={disabled}
      aria-describedby={compact ? undefined : "mode-hint"}>
      <legend>Interview mode</legend>
      <div className="mode-options">
        <label>
          <input type="radio" name="answerMode" value="text" checked={mode === "text"} onChange={() => onChange("text")} />
          <FiEdit3 aria-hidden="true" /> Text
        </label>
        <label>
          <input type="radio" name="answerMode" value="voice" checked={mode === "voice"}
            disabled={!available} onChange={() => onChange("voice")} />
          <FiMic aria-hidden="true" /> Voice
        </label>
      </div>
      {!compact && <p id="mode-hint">{hint}</p>}
    </fieldset>
  );
}

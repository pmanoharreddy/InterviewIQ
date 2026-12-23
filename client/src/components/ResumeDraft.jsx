import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { titleFor } from "../interviews";

export default function ResumeDraft({ disabled = false }) {
  const { draft, saveDraft, storage } = useOutletContext();
  const [discardTarget, setDiscardTarget] = useState(null);
  if (!draft) return null;
  return (
    <section className="resume-strip" aria-label="Unfinished interview">
      <div>
        <span className="draft-label">{draft.evaluationPending ? "Feedback pending" : "In progress"}</span>
        <strong>{draft.company && draft.company + " · "}{titleFor(draft)}{draft.adaptive && " · Adaptive"}{draft.answerMode === "voice" && " · Voice"}</strong>
        <p>{draft.evaluationPending ? "Answers ready for review" :
          `Question ${draft.questionNumber || 1} of ${draft.totalQuestions || 10}${draft.followUp ? " · Follow-up" : ""}`}
          {" · "}{storage === "browser" ? "Saved in this browser" :
            storage === "memory" ? "Unsaved · Keep this page open" : "This tab only"}</p>
      </div>
      <div className="draft-actions">
        {discardTarget === draft ? (
          <>
            <span role="alert">Remove this draft and its answers{draft.keepOnDevice ? " from this browser" : " from this tab"}?</span>
            <button type="button" className="quiet" onClick={() => setDiscardTarget(null)}>Keep draft</button>
            <button type="button" className="quiet" disabled={disabled} onClick={() => { setDiscardTarget(null); saveDraft(null); }}>Yes, discard</button>
          </>
        ) : (
          <>
            <button type="button" className="quiet" disabled={disabled} onClick={() => setDiscardTarget(draft)}>Discard</button>
            <Link className="quiet" to="/interview/session">{draft.evaluationPending ? "Get feedback →" : "Resume interview →"}</Link>
          </>
        )}
      </div>
    </section>
  );
}

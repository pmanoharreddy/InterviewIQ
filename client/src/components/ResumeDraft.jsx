import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { titleFor } from "../interviews";

export default function ResumeDraft() {
  const { draft, saveDraft } = useOutletContext();
  const [confirming, setConfirming] = useState(false);
  if (!draft) return null;
  return (
    <div className="resume-strip">
      <div>
        <strong>{titleFor(draft)}</strong>
        <p>{draft.evaluationPending ? "Answers ready for review" :
          `Question ${draft.questionNumber || 1} of ${draft.totalQuestions || 10}`}</p>
      </div>
      <div className="draft-actions">
        {confirming ? (
          <>
            <span role="alert">Remove this draft and its answers from this tab?</span>
            <button type="button" className="quiet" onClick={() => setConfirming(false)}>Keep draft</button>
            <button type="button" className="quiet" onClick={() => { setConfirming(false); saveDraft(null); }}>Yes, discard</button>
          </>
        ) : (
          <>
            <button type="button" className="quiet" onClick={() => setConfirming(true)}>Discard</button>
            <Link className="quiet" to="/interview/session">Resume interview →</Link>
          </>
        )}
      </div>
    </div>
  );
}

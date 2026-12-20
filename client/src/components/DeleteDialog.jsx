import { useEffect, useRef, useState } from "react";
import { api, requestError } from "../config";
import "./DeleteDialog.css";

export default function DeleteDialog({ kind, path, children, onCancel, onRemoved }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    return () => modal.close();
  }, []);

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await api.delete(path, { timeout: 15000 });
      if (!data?.success) throw new Error("Missing confirmation");
      onRemoved(kind === "interview" ? "Interview deleted." : "Assessment deleted.");
    } catch (err) {
      if (err.response?.status === 404 && err.response.data?.code === kind.toUpperCase() + "_NOT_FOUND") {
        onRemoved("This " + kind + " is no longer in your history.");
        return;
      }
      setError(requestError(err, "Couldn’t confirm deletion. Please try again."));
      setBusy(false);
    }
  }

  return (
    <dialog className="delete-dialog" ref={dialog} aria-labelledby="delete-heading" aria-describedby="delete-details"
      onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}>
      <h2 id="delete-heading">Delete this {kind}?</h2>
      <div id="delete-details">{children}</div>
      {error && <p role="alert">{error}</p>}
      <div className="delete-actions">
        <button type="button" className="quiet" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" className="ink-link" disabled={busy} onClick={remove}>
          {busy ? "Deleting…" : "Delete " + kind}
        </button>
      </div>
    </dialog>
  );
}

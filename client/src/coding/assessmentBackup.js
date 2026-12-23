import { languages } from "./solution.js";

const prefix = userId => "interviewiq:assessment:" + userId + ":";
const keys = ["language", "flagged", ...Object.keys(languages)];

export function sameAnswers(a, b) {
  return a?.length === b.length && b.every((answer, i) =>
    keys.every(key => a[i]?.[key] === answer[key]));
}

function valid(answers, count) {
  return Array.isArray(answers) && answers.length === count && answers.every(answer =>
    Object.hasOwn(languages, answer?.language) && typeof answer.flagged === "boolean" &&
    Object.keys(answer).every(key => keys.includes(key)) &&
    Object.keys(languages).every(key => answer[key] === undefined ||
      (typeof answer[key] === "string" && answer[key].length <= 12000)));
}

// Keep only unsynced solutions and flags in this tab. Never restore a deadline,
// test results, or an attempt state from browser storage.
export function assessmentBackup(userId, attempt, browser = window) {
  const key = prefix(userId) + attempt.id;
  let raw;
  let record;
  try {
    raw = browser.sessionStorage.getItem(key);
    const saved = JSON.parse(raw);
    if (Number.isSafeInteger(saved?.revision) && saved.revision >= 0 &&
        valid(saved.answers, attempt.answers.length) &&
        (!saved.pending || valid(saved.pending, attempt.answers.length))) record = saved;
  } catch { /* The server copy is still available if tab storage is blocked. */ }

  // An earlier PATCH may have reached the server just before the tab was
  // refreshed. Recognize its exact contents before replaying newer edits.
  const active = attempt.state === "active";
  const sameRevision = record?.revision === attempt.revision;
  const acknowledged = record?.pending && record.revision + 1 === attempt.revision &&
    sameAnswers(record.pending, attempt.answers);
  const differs = record && !sameAnswers(record.answers, attempt.answers);
  const recover = active && ((sameRevision && (differs || record?.pending)) || (acknowledged && differs));

  function write(snapshot) {
    try {
      const storage = browser.sessionStorage;
      // A late response from an unmounted page must not erase newer work.
      if (storage.getItem(key) !== raw) return false;
      const next = snapshot ? JSON.stringify(snapshot) : null;
      if (next === null) storage.removeItem(key);
      else storage.setItem(key, next);
      raw = next;
      return true;
    } catch {
      return false;
    }
  }

  return {
    restored: recover ? record.answers : null,
    pending: recover && sameRevision ? record.pending : null,
    unsynced: differs && !recover ? record.answers : null,
    write,
    clear: () => write(null),
  };
}

export function removeAssessmentBackup(userId, attemptId, browser = window) {
  try {
    browser.sessionStorage.removeItem(prefix(userId) + attemptId);
  } catch { /* Storage may be blocked even after a successful deletion. */ }
}

export function clearAssessmentBackups(userId, browser = window) {
  try {
    const storage = browser.sessionStorage;
    for (let i = storage.length - 1; i >= 0; i--) {
      const key = storage.key(i);
      if (key?.startsWith(prefix(userId))) storage.removeItem(key);
    }
  } catch { /* Nothing accessible to clear. */ }
}
